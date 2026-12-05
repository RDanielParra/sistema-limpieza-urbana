using System.Collections.Concurrent;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;
using Microsoft.Extensions.Caching.Memory;

namespace LimpiezaUrbana.API.Services;

public sealed class AnalistaScope
{
    public int[]? CategoriasPermitidasIds { get; init; }
    public DateOnly? FechaInicioPermitida { get; init; }
    public DateOnly? FechaFinPermitida { get; init; }

    public bool TieneRestricciones =>
        (CategoriasPermitidasIds is { Length: > 0 }) ||
        FechaInicioPermitida.HasValue ||
        FechaFinPermitida.HasValue;
}

public interface IAnalistaScopeService
{
    Task<AnalistaScope> ObtenerAlcanceAsync(int usuarioId);
    Task InvalidarCacheAsync(int usuarioId);
}

public sealed class AnalistaScopeService : IAnalistaScopeService
{
    private readonly IDbConnectionFactory _db;
    private readonly IMemoryCache _cache;
    private readonly ConcurrentDictionary<int, UserGate> _gates = new();

    public AnalistaScopeService(IDbConnectionFactory db, IMemoryCache cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task<AnalistaScope> ObtenerAlcanceAsync(int usuarioId)
    {
        using var scopeLock = await UserCacheGate.Scope.EnterAsync(usuarioId);
        var key = BuildCacheKey(usuarioId);
        var gate = _gates.GetOrAdd(usuarioId, _ => new UserGate());

        long epochBefore;
        lock (gate.Sync)
        {
            if (_cache.TryGetValue(key, out AnalistaScope? cached) && cached is not null)
            {
                return cached;
            }
            epochBefore = gate.Epoch;
        }

        const string sql = """
            SELECT fecha_inicio_permitida, fecha_fin_permitida
            FROM usuarios
            WHERE id = @UsuarioId
            LIMIT 1;

            SELECT categoria_id
            FROM usuario_categorias
            WHERE usuario_id = @UsuarioId
            ORDER BY categoria_id ASC;
            """;

        using var conn = _db.CreateConnection();
        using var multi = await conn.QueryMultipleAsync(sql, new { UsuarioId = usuarioId });

        var fechas = await multi.ReadFirstOrDefaultAsync<FechasRow>();
        var categorias = (await multi.ReadAsync<int>()).Distinct().ToArray();

        var scope = new AnalistaScope
        {
            CategoriasPermitidasIds = categorias.Length > 0 ? categorias : null,
            FechaInicioPermitida = fechas?.FechaInicioPermitida,
            FechaFinPermitida = fechas?.FechaFinPermitida
        };

        lock (gate.Sync)
        {
            if (gate.Epoch == epochBefore)
            {
                _cache.Set(key, scope, TimeSpan.FromSeconds(45));
            }
        }

        return scope;
    }

    public async Task InvalidarCacheAsync(int usuarioId)
    {
        using var scopeLock = await UserCacheGate.Scope.EnterAsync(usuarioId);
        var key = BuildCacheKey(usuarioId);
        var gate = _gates.GetOrAdd(usuarioId, _ => new UserGate());

        lock (gate.Sync)
        {
            gate.Epoch++;
            _cache.Remove(key);
        }
    }

    /// <summary>
    /// Aplica las restricciones del rol Analista sobre un filtro de estadísticas.
    /// Retorna false si la intersección resultante es vacía (sin datos posibles).
    /// </summary>
    public static bool AplicarRestriccionesFiltro(EstadisticasFiltroQuery filtro, AnalistaScope scope)
    {
        // 1. Restricción de categorías
        if (scope.CategoriasPermitidasIds is { Length: > 0 } permitidas)
        {
            if (filtro.CategoriaIds is null || filtro.CategoriaIds.Length == 0)
            {
                filtro.CategoriaIds = permitidas.ToArray();
            }
            else
            {
                var setPermitidas = permitidas.ToHashSet();
                var interseccion = filtro.CategoriaIds
                    .Where(setPermitidas.Contains)
                    .Distinct()
                    .ToArray();

                if (interseccion.Length == 0)
                {
                    filtro.CategoriaIds = [-1];
                    return false;
                }

                filtro.CategoriaIds = interseccion;
            }
        }

        // 2. Restricción de rango de fechas
        if (scope.FechaInicioPermitida.HasValue || scope.FechaFinPermitida.HasValue)
        {
            var inicioEfectivo = filtro.FechaInicio;
            var finEfectivo = filtro.FechaFin;

            // Si el cliente pidió anio (y opcionalmente mes), convertirlo a rango explícito antes de recortar
            if (filtro.Anio.HasValue)
            {
                DateOnly rangoAnioInicio;
                DateOnly rangoAnioFin;
                if (filtro.Mes is >= 1 and <= 12)
                {
                    rangoAnioInicio = new DateOnly(filtro.Anio.Value, filtro.Mes.Value, 1);
                    rangoAnioFin = new DateOnly(
                        filtro.Anio.Value,
                        filtro.Mes.Value,
                        DateTime.DaysInMonth(filtro.Anio.Value, filtro.Mes.Value));
                }
                else
                {
                    rangoAnioInicio = new DateOnly(filtro.Anio.Value, 1, 1);
                    rangoAnioFin = new DateOnly(filtro.Anio.Value, 12, 31);
                }

                inicioEfectivo = inicioEfectivo.HasValue && inicioEfectivo.Value > rangoAnioInicio
                    ? inicioEfectivo.Value
                    : rangoAnioInicio;
                finEfectivo = finEfectivo.HasValue && finEfectivo.Value < rangoAnioFin
                    ? finEfectivo.Value
                    : rangoAnioFin;

                filtro.Anio = null;
                filtro.Mes = null;
            }

            if (scope.FechaInicioPermitida.HasValue)
            {
                inicioEfectivo = !inicioEfectivo.HasValue || inicioEfectivo.Value < scope.FechaInicioPermitida.Value
                    ? scope.FechaInicioPermitida.Value
                    : inicioEfectivo.Value;
            }

            if (scope.FechaFinPermitida.HasValue)
            {
                finEfectivo = !finEfectivo.HasValue || finEfectivo.Value > scope.FechaFinPermitida.Value
                    ? scope.FechaFinPermitida.Value
                    : finEfectivo.Value;
            }

            if (inicioEfectivo.HasValue && finEfectivo.HasValue && inicioEfectivo.Value > finEfectivo.Value)
            {
                return false;
            }

            filtro.FechaInicio = inicioEfectivo;
            filtro.FechaFin = finEfectivo;
        }

        return true;
    }

    private static string BuildCacheKey(int usuarioId) => $"analista_scope_{usuarioId}";

    private sealed class UserGate
    {
        public object Sync { get; } = new();
        public long Epoch { get; set; }
    }

    private sealed class FechasRow
    {
        public DateOnly? FechaInicioPermitida { get; set; }
        public DateOnly? FechaFinPermitida { get; set; }
    }
}

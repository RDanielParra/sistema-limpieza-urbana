using System.Globalization;
using System.Text;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;

namespace LimpiezaUrbana.API.Services;

public interface IEstadisticasService
{
    Task<EstadisticasResponse> ObtenerEstadisticasAsync(EstadisticasFiltroQuery filtro);
    Task<IEnumerable<CategoriaCatalogoDto>> ObtenerCategoriasAsync();
    Task<RegistrosPaginadosResponse> ListarRegistrosAsync(EstadisticasRegistrosQuery filtro, int limite, int offset);
    Task<List<RegistroOperativoConsultaDto>> ObtenerRegistrosParaExportarAsync(EstadisticasRegistrosQuery filtro, int maxFilas = 50000);
    Task<byte[]> ExportarRegistrosCsvAsync(EstadisticasRegistrosQuery filtro, int maxFilas = 50000);
}

public sealed class EstadisticasService : IEstadisticasService
{
    private const string RegistrosWhereSql = """
        WHERE (CAST(@FechaInicio AS DATE) IS NULL OR r.fecha >= CAST(@FechaInicio AS DATE))
          AND (CAST(@FechaFin AS DATE) IS NULL OR r.fecha <= CAST(@FechaFin AS DATE))
          AND (CAST(@Mes AS INT) IS NULL OR EXTRACT(MONTH FROM r.fecha) = CAST(@Mes AS INT))
          AND (CAST(@Anio AS INT) IS NULL OR EXTRACT(YEAR FROM r.fecha) = CAST(@Anio AS INT))
          AND (CAST(@CategoriaIds AS INT[]) IS NULL OR r.categoria_id = ANY(CAST(@CategoriaIds AS INT[])))
          AND (CAST(@NoCuadrilla AS SMALLINT) IS NULL OR cu.numero = CAST(@NoCuadrilla AS SMALLINT))
          AND (
              CAST(@TextoPattern AS TEXT) IS NULL
              OR r.ubicacion ILIKE CAST(@TextoPattern AS TEXT) ESCAPE '\'
              OR r.solicitado_raw ILIKE CAST(@TextoPattern AS TEXT) ESCAPE '\'
              OR COALESCE(r.numero_oficio, '') ILIKE CAST(@TextoPattern AS TEXT) ESCAPE '\'
              OR c.nombre ILIKE CAST(@TextoPattern AS TEXT) ESCAPE '\'
              OR EXISTS (
                  SELECT 1
                  FROM registro_actividades ra
                  INNER JOIN catalogo_actividades ca ON ca.id = ra.actividad_id
                  WHERE ra.registro_id = r.id
                    AND (
                        ca.clave ILIKE CAST(@TextoPattern AS TEXT) ESCAPE '\'
                        OR ca.nombre ILIKE CAST(@TextoPattern AS TEXT) ESCAPE '\'
                    )
              )
              OR (CAST(@TextoNum AS SMALLINT) IS NOT NULL AND cu.numero = CAST(@TextoNum AS SMALLINT))
              OR (CAST(@TextoLong AS BIGINT) IS NOT NULL AND r.id = CAST(@TextoLong AS BIGINT))
          )
        """;

    private static readonly TimeSpan CacheTtlEstadisticas = TimeSpan.FromMinutes(3);
    private static readonly TimeSpan CacheTtlCategorias = TimeSpan.FromMinutes(10);

    private readonly IDbConnectionFactory _db;
    private readonly IEstadisticasCacheService _cache;

    public EstadisticasService(IDbConnectionFactory db, IEstadisticasCacheService cache)
    {
        _db = db;
        _cache = cache;
    }

    public Task<EstadisticasResponse> ObtenerEstadisticasAsync(EstadisticasFiltroQuery filtro)
    {
        var catsKey = filtro.CategoriaIds is { Length: > 0 }
            ? string.Join(",", filtro.CategoriaIds.OrderBy(id => id))
            : "*";
        var cacheKey = $"est:{filtro.FechaInicio:yyyyMMdd}:{filtro.FechaFin:yyyyMMdd}:{filtro.Mes}:{filtro.Anio}:{catsKey}";

        return _cache.GetOrCreateAsync(cacheKey, CacheTtlEstadisticas, async () =>
        {
            var parametros = CrearParametrosFiltro(filtro);

            const string spArgs = "CAST(@FechaInicio AS DATE), CAST(@FechaFin AS DATE), CAST(@Mes AS INT), CAST(@Anio AS INT), CAST(@CategoriaIds AS INT[])";
            const string batchSql = $"""
                SELECT * FROM sp_estadisticas_totales({spArgs});
                SELECT * FROM sp_estadisticas_por_categoria({spArgs});
                SELECT * FROM sp_estadisticas_por_actividad({spArgs});
                SELECT * FROM sp_estadisticas_series_fecha({spArgs});
                SELECT * FROM sp_estadisticas_series_mes({spArgs});
                """;

            using var conn = _db.CreateConnection();
            using var multi = await conn.QueryMultipleAsync(batchSql, parametros);

            var totales = await multi.ReadSingleAsync<TotalesAcumuladosDto>();
            var porCategoria = (await multi.ReadAsync<EstadisticaCategoriaDto>()).ToList();
            var porActividad = (await multi.ReadAsync<EstadisticaActividadDto>()).ToList();
            var seriesFechaRaw = await multi.ReadAsync<SerieFechaRow>();
            var seriesMes = (await multi.ReadAsync<SerieMesDto>()).ToList();

            return new EstadisticasResponse
            {
                Totales = totales,
                PorCategoria = porCategoria,
                PorActividad = porActividad,
                SeriesPorFecha = seriesFechaRaw
                    .Select(r => new SerieFechaDto
                    {
                        Fecha = DateOnly.FromDateTime(r.FechaDt),
                        TotalRegistros = r.TotalRegistros,
                        Ml = r.Ml,
                        M2 = r.M2,
                        M3 = r.M3,
                        Kg = r.Kg
                    })
                    .ToList(),
                SeriesPorMes = seriesMes
            };
        });
    }

    public async Task<IEnumerable<CategoriaCatalogoDto>> ObtenerCategoriasAsync()
    {
        return await _cache.GetOrCreateAsync("est:categorias", CacheTtlCategorias, async () =>
        {
            const string sql = """
                SELECT id, nombre, descripcion
                FROM categorias
                ORDER BY id ASC;
                """;

            using var conn = _db.CreateConnection();
            return (await conn.QueryAsync<CategoriaCatalogoDto>(sql)).ToList();
        });
    }

    public async Task<RegistrosPaginadosResponse> ListarRegistrosAsync(
        EstadisticasRegistrosQuery filtro,
        int limite,
        int offset)
    {
        var queryParams = CrearParametrosRegistros(filtro, limite, offset);

        // Consulta consolidada en un solo viaje a BD (totales sin multiplicar por actividades + página actual)
        // Índices recomendados opcionales en Supabase para búsqueda/filtros:
        //   CREATE INDEX IF NOT EXISTS idx_registros_fecha_id_desc ON registros_operativos(fecha DESC, id DESC);
        //   CREATE INDEX IF NOT EXISTS idx_registros_cuadrilla ON registros_operativos(cuadrilla_id);
        //   CREATE INDEX IF NOT EXISTS idx_registros_numero_oficio ON registros_operativos(numero_oficio);
        const string batchSql = $"""
            SELECT
                COUNT(*)::BIGINT AS total_registros,
                COALESCE(SUM(r.ml), 0) AS ml,
                COALESCE(SUM(r.m2), 0) AS m2,
                COALESCE(SUM(r.m3), 0) AS m3,
                COALESCE(SUM(r.kg), 0) AS kg
            FROM registros_operativos r
            INNER JOIN categorias c ON c.id = r.categoria_id
            LEFT JOIN cuadrillas cu ON cu.id = r.cuadrilla_id
            {RegistrosWhereSql};

            WITH pagina AS (
                SELECT
                    r.id,
                    r.carga_id,
                    r.fecha::TIMESTAMP AS fecha_dt,
                    cu.numero AS no_cuadrilla,
                    r.ubicacion,
                    r.solicitado_raw,
                    r.numero_oficio,
                    c.nombre AS categoria,
                    r.ml,
                    r.m2,
                    r.m3,
                    r.kg
                FROM registros_operativos r
                INNER JOIN categorias c ON c.id = r.categoria_id
                LEFT JOIN cuadrillas cu ON cu.id = r.cuadrilla_id
                {RegistrosWhereSql}
                ORDER BY r.fecha DESC, r.id DESC
                LIMIT @Limite
                OFFSET @Offset
            )
            SELECT
                p.id,
                p.carga_id,
                p.fecha_dt,
                p.no_cuadrilla,
                p.ubicacion,
                p.solicitado_raw,
                p.numero_oficio,
                p.categoria,
                COALESCE((
                    SELECT STRING_AGG(ca.clave, ', ' ORDER BY ca.id)
                    FROM registro_actividades ra
                    INNER JOIN catalogo_actividades ca ON ca.id = ra.actividad_id
                    WHERE ra.registro_id = p.id
                ), '') AS actividades,
                p.ml,
                p.m2,
                p.m3,
                p.kg
            FROM pagina p
            ORDER BY p.fecha_dt DESC, p.id DESC;
            """;

        using var conn = _db.CreateConnection();
        using var multi = await conn.QueryMultipleAsync(batchSql, queryParams);

        var totales = await multi.ReadSingleAsync<TotalesAcumuladosDto>();
        var rows = await multi.ReadAsync<RegistroRow>();

        var items = rows.Select(r => new RegistroOperativoConsultaDto
        {
            Id = r.Id,
            CargaId = r.CargaId,
            Fecha = DateOnly.FromDateTime(r.FechaDt),
            NoCuadrilla = r.NoCuadrilla,
            Ubicacion = r.Ubicacion,
            SolicitadoRaw = r.SolicitadoRaw,
            NumeroOficio = r.NumeroOficio,
            Categoria = r.Categoria,
            Actividades = string.IsNullOrWhiteSpace(r.Actividades)
                ? new List<string>()
                : r.Actividades.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).ToList(),
            Ml = r.Ml,
            M2 = r.M2,
            M3 = r.M3,
            Kg = r.Kg
        }).ToList();

        return new RegistrosPaginadosResponse
        {
            Items = items,
            Total = totales.TotalRegistros,
            Limite = limite,
            Offset = offset,
            Totales = totales
        };
    }

    public async Task<List<RegistroOperativoConsultaDto>> ObtenerRegistrosParaExportarAsync(
        EstadisticasRegistrosQuery filtro,
        int maxFilas = 50000)
    {
        var limiteSeguro = Math.Clamp(maxFilas, 1, 50000);
        var queryParams = CrearParametrosRegistros(filtro, limiteSeguro, 0);

        const string sql = $"""
            WITH filtrados AS (
                SELECT
                    r.id,
                    r.carga_id,
                    r.fecha::TIMESTAMP AS fecha_dt,
                    cu.numero AS no_cuadrilla,
                    r.ubicacion,
                    r.solicitado_raw,
                    r.numero_oficio,
                    c.nombre AS categoria,
                    r.ml,
                    r.m2,
                    r.m3,
                    r.kg
                FROM registros_operativos r
                INNER JOIN categorias c ON c.id = r.categoria_id
                LEFT JOIN cuadrillas cu ON cu.id = r.cuadrilla_id
                {RegistrosWhereSql}
                ORDER BY r.fecha DESC, r.id DESC
                LIMIT @Limite
            )
            SELECT
                f.id,
                f.carga_id,
                f.fecha_dt,
                f.no_cuadrilla,
                f.ubicacion,
                f.solicitado_raw,
                f.numero_oficio,
                f.categoria,
                COALESCE((
                    SELECT STRING_AGG(ca.clave, ', ' ORDER BY ca.id)
                    FROM registro_actividades ra
                    INNER JOIN catalogo_actividades ca ON ca.id = ra.actividad_id
                    WHERE ra.registro_id = f.id
                ), '') AS actividades,
                f.ml,
                f.m2,
                f.m3,
                f.kg
            FROM filtrados f
            ORDER BY f.fecha_dt DESC, f.id DESC;
            """;

        using var conn = _db.CreateConnection();
        var rows = await conn.QueryAsync<RegistroRow>(sql, queryParams);

        return rows.Select(r => new RegistroOperativoConsultaDto
        {
            Id = r.Id,
            CargaId = r.CargaId,
            Fecha = DateOnly.FromDateTime(r.FechaDt),
            NoCuadrilla = r.NoCuadrilla,
            Ubicacion = r.Ubicacion,
            SolicitadoRaw = r.SolicitadoRaw,
            NumeroOficio = r.NumeroOficio,
            Categoria = r.Categoria,
            Actividades = string.IsNullOrWhiteSpace(r.Actividades)
                ? new List<string>()
                : r.Actividades.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).ToList(),
            Ml = r.Ml,
            M2 = r.M2,
            M3 = r.M3,
            Kg = r.Kg
        }).ToList();
    }

    public async Task<byte[]> ExportarRegistrosCsvAsync(EstadisticasRegistrosQuery filtro, int maxFilas = 50000)
    {
        var items = await ObtenerRegistrosParaExportarAsync(filtro, maxFilas);

        var sb = new StringBuilder();
        sb.AppendLine("ID,Carga,Fecha,Cuadrilla,Ubicación,Categoría,Folio / Oficio,Solicitó,Acciones,Barrido (ml),Área (m²),Volumen (m³),Peso (kg)");

        foreach (var r in items)
        {
            var fechaStr = r.Fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var cuadrillaStr = r.NoCuadrilla.HasValue ? r.NoCuadrilla.Value.ToString(CultureInfo.InvariantCulture) : string.Empty;
            var actividadesStr = string.Join(", ", r.Actividades);

            sb.Append(r.Id.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(r.CargaId.ToString(CultureInfo.InvariantCulture)).Append(',')
              .Append(fechaStr).Append(',')
              .Append(cuadrillaStr).Append(',')
              .Append(EscaparCsv(r.Ubicacion)).Append(',')
              .Append(EscaparCsv(r.Categoria)).Append(',')
              .Append(EscaparCsv(r.NumeroOficio)).Append(',')
              .Append(EscaparCsv(r.SolicitadoRaw)).Append(',')
              .Append(EscaparCsv(actividadesStr)).Append(',')
              .Append(r.Ml.ToString("0.##", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.M2.ToString("0.##", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.M3.ToString("0.##", CultureInfo.InvariantCulture)).Append(',')
              .Append(r.Kg.ToString("0.##", CultureInfo.InvariantCulture))
              .AppendLine();
        }

        var bom = Encoding.UTF8.GetPreamble();
        var body = Encoding.UTF8.GetBytes(sb.ToString());
        var result = new byte[bom.Length + body.Length];
        Buffer.BlockCopy(bom, 0, result, 0, bom.Length);
        Buffer.BlockCopy(body, 0, result, bom.Length, body.Length);
        return result;
    }

    private static object CrearParametrosRegistros(EstadisticasRegistrosQuery filtro, int limite, int offset)
    {
        var baseParams = CrearParametrosFiltro(filtro);
        var textoLimpio = string.IsNullOrWhiteSpace(filtro.Texto) ? null : filtro.Texto.Trim();
        var textoPattern = textoLimpio is null ? null : $"%{EscaparLike(textoLimpio)}%";

        short? textoNum = textoLimpio is not null &&
                          short.TryParse(textoLimpio, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsedShort)
            ? parsedShort
            : null;

        long? textoLong = textoLimpio is not null &&
                          long.TryParse(textoLimpio, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsedLong)
            ? parsedLong
            : null;

        return new
        {
            baseParams.FechaInicio,
            baseParams.FechaFin,
            baseParams.Mes,
            baseParams.Anio,
            baseParams.CategoriaIds,
            filtro.NoCuadrilla,
            TextoPattern = textoPattern,
            TextoNum = textoNum,
            TextoLong = textoLong,
            Limite = limite,
            Offset = offset
        };
    }

    private static string EscaparCsv(string? valor)
    {
        if (string.IsNullOrEmpty(valor))
            return string.Empty;

        var limpio = valor.Replace("\r\n", " ").Replace('\r', ' ').Replace('\n', ' ');

        // Mitigar CSV Formula Injection en Excel
        if (limpio.Length > 0 && limpio[0] is '=' or '+' or '-' or '@' or '\t')
        {
            limpio = "'" + limpio;
        }

        if (limpio.Contains(',') || limpio.Contains('"'))
        {
            return $"\"{limpio.Replace("\"", "\"\"")}\"";
        }

        return limpio;
    }

    private static string EscaparLike(string texto) =>
        texto
            .Replace("\\", "\\\\")
            .Replace("%", "\\%")
            .Replace("_", "\\_");

    private static FiltroSqlParams CrearParametrosFiltro(EstadisticasFiltroQuery filtro) => new()
    {
        FechaInicio = filtro.FechaInicio?.ToDateTime(TimeOnly.MinValue),
        FechaFin = filtro.FechaFin?.ToDateTime(TimeOnly.MinValue),
        Mes = filtro.Mes,
        Anio = filtro.Anio,
        CategoriaIds = filtro.CategoriaIds is { Length: > 0 } ? filtro.CategoriaIds : null
    };

    private sealed class FiltroSqlParams
    {
        public DateTime? FechaInicio { get; init; }
        public DateTime? FechaFin { get; init; }
        public int? Mes { get; init; }
        public int? Anio { get; init; }
        public int[]? CategoriaIds { get; init; }
    }

    private sealed class SerieFechaRow
    {
        public DateTime FechaDt { get; set; }
        public long TotalRegistros { get; set; }
        public decimal Ml { get; set; }
        public decimal M2 { get; set; }
        public decimal M3 { get; set; }
        public decimal Kg { get; set; }
    }

    private sealed class RegistroRow
    {
        public long Id { get; set; }
        public int CargaId { get; set; }
        public DateTime FechaDt { get; set; }
        public short? NoCuadrilla { get; set; }
        public string Ubicacion { get; set; } = string.Empty;
        public string SolicitadoRaw { get; set; } = string.Empty;
        public string? NumeroOficio { get; set; }
        public string Categoria { get; set; } = string.Empty;
        public string Actividades { get; set; } = string.Empty;
        public decimal Ml { get; set; }
        public decimal M2 { get; set; }
        public decimal M3 { get; set; }
        public decimal Kg { get; set; }
    }
}

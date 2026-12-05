using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using Dapper;
using LimpiezaUrbana.API.Data;
using LimpiezaUrbana.API.DTOs;
using Npgsql;

namespace LimpiezaUrbana.API.Services;

public sealed class CargaMensualDuplicadaException : Exception
{
    public int Mes { get; }
    public int Anio { get; }
    public string ArchivoExistente { get; }

    public CargaMensualDuplicadaException(int mes, int anio, string archivoExistente)
        : base($"Ya existe una carga mensual para {mes:D2}/{anio} ('{archivoExistente}'). Confirma el reemplazo para sobrescribirla.")
    {
        Mes = mes;
        Anio = anio;
        ArchivoExistente = archivoExistente;
    }
}

public sealed class SolicitudEliminacionConflictException : Exception
{
    public SolicitudEliminacionConflictException(string message) : base(message) { }
}

public interface IReportesPersistenceService
{
    Task<ConfirmarReporteResponse> ConfirmarAsync(ConfirmarReporteRequest request, int usuarioId);
    Task<IEnumerable<CargaMensualDto>> ListarCargasAsync(int? soloUsuarioId = null, int? ultimosDias = null);
    Task<EliminarCargaResponse?> EliminarCargaAsync(int cargaId, int actorUsuarioId);
    Task<SolicitudEliminacionCargaDto> SolicitarEliminacionAsync(int cargaId, int usuarioId, string motivo, int ventanaRecienteDias = 30);
    Task<IEnumerable<SolicitudEliminacionCargaDto>> ListarSolicitudesEliminacionAsync(int? soloUsuarioId = null, bool soloPendientes = false);
    Task<EliminarCargaResponse?> AprobarSolicitudEliminacionAsync(int solicitudId, int desarrolladorId);
    Task<SolicitudEliminacionCargaDto?> RechazarSolicitudEliminacionAsync(int solicitudId, int desarrolladorId, string? comentario);
}

public sealed class ReportesPersistenceService : IReportesPersistenceService
{
    private const decimal FactorDefault = 1650m / 14m;

    private static readonly Dictionary<string, string> NombresActividadesEstandar = new(StringComparer.OrdinalIgnoreCase)
    {
        ["BM"] = "Barrido Manual",
        ["CZ"] = "Chapoleo / Deshierbe",
        ["PB"] = "Papeleo / Basura",
        ["LB"] = "Levantamiento de Basura",
        ["LE"] = "Levantamiento de Escombro",
        ["LT"] = "Levantamiento de Tierra",
        ["LR"] = "Levantamiento de Rama",
        ["LM"] = "Lavado de Muros",
        ["LA"] = "Levantamiento de Árboles"
    };

    private static readonly Dictionary<string, string> CategoriasOficialesPorClave = new(StringComparer.OrdinalIgnoreCase)
    {
        ["recorrido diario"] = "Recorrido Diario",
        ["ciga"] = "CIGA",
        ["oficio"] = "OFICIO",
        ["oficios"] = "OFICIO",
        ["escuelas"] = "Escuelas",
        ["escuela"] = "Escuelas",
        ["panteones"] = "Panteones",
        ["panteon"] = "Panteones",
        ["puentes"] = "Puentes",
        ["puente"] = "Puentes",
        ["feria / expomex"] = "Feria / Expomex",
        ["feria/expomex"] = "Feria / Expomex",
        ["expomex"] = "Feria / Expomex",
        ["feria"] = "Feria / Expomex",
        ["descacharrizacion"] = "Descacharrizacion",
        ["otros"] = "Otros"
    };

    private static readonly Regex EspaciosMultiplesRegex = new(@"\s+", RegexOptions.Compiled);

    private readonly IDbConnectionFactory _db;
    private readonly IEstadisticasCacheService _cache;
    private readonly ILogger<ReportesPersistenceService> _logger;
    private readonly decimal _factorKgPorM3;

    public ReportesPersistenceService(
        IDbConnectionFactory db,
        IEstadisticasCacheService cache,
        IConfiguration configuration,
        ILogger<ReportesPersistenceService> logger)
    {
        _db = db;
        _cache = cache;
        _logger = logger;
        _factorKgPorM3 = configuration.GetValue<decimal?>("Excel:FactorKgPorM3") ?? FactorDefault;
    }

    public static string NormalizarCategoriaOficial(string? categoriaRaw)
    {
        if (string.IsNullOrWhiteSpace(categoriaRaw))
            return "Otros";

        var clave = QuitarAcentos(CompactarEspacios(categoriaRaw)).ToLowerInvariant();
        return CategoriasOficialesPorClave.TryGetValue(clave, out var oficial)
            ? oficial
            : "Otros";
    }

    public static IEnumerable<string> NormalizarActividadesRegistro(IEnumerable<string> actividades) =>
        actividades
            .Where(a => !string.IsNullOrWhiteSpace(a))
            .SelectMany(a => a.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
            .Select(a => CompactarEspacios(a).ToUpperInvariant())
            .Where(a => a.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase);

    public async Task<ConfirmarReporteResponse> ConfirmarAsync(ConfirmarReporteRequest request, int usuarioId)
    {
        var mesFinal = request.Mes ?? request.Registros[0].Fecha.Month;
        var anioFinal = request.Anio ?? request.Registros[0].Fecha.Year;

        using var conn = _db.CreateConnection();
        conn.Open();
        using var tx = conn.BeginTransaction();

        try
        {
            await conn.ExecuteAsync(
                "SELECT pg_advisory_xact_lock(@LockKey);",
                new { LockKey = (anioFinal * 100) + mesFinal },
                tx);

            var cargaExistente = await conn.QueryFirstOrDefaultAsync<string?>(
                "SELECT nombre_archivo FROM cargas_mensuales WHERE mes = @Mes AND anio = @Anio LIMIT 1;",
                new { Mes = mesFinal, Anio = anioFinal },
                tx);

            if (cargaExistente is not null && !request.ReemplazarExistente)
            {
                throw new CargaMensualDuplicadaException(mesFinal, anioFinal, cargaExistente);
            }

            var cargasEliminadas = await conn.ExecuteAsync(
                "DELETE FROM cargas_mensuales WHERE mes = @Mes AND anio = @Anio;",
                new { Mes = mesFinal, Anio = anioFinal },
                tx);

            const string insertCargaSql = """
                INSERT INTO cargas_mensuales (mes, anio, nombre_archivo, usuario_id)
                VALUES (@Mes, @Anio, @NombreArchivo, @UsuarioId)
                RETURNING id;
                """;

            var cargaId = await conn.ExecuteScalarAsync<int>(insertCargaSql, new
            {
                Mes = mesFinal,
                Anio = anioFinal,
                NombreArchivo = request.NombreArchivo.Trim(),
                UsuarioId = usuarioId
            }, tx);

            var cuadrillasMap = (await conn.QueryAsync<(int Id, short Numero)>(
                "SELECT id, numero FROM cuadrillas;", transaction: tx))
                .ToDictionary(x => (int)x.Numero, x => x.Id);

            var categoriasMap = (await conn.QueryAsync<(int Id, string Nombre)>(
                "SELECT id, nombre FROM categorias;", transaction: tx))
                .ToDictionary(x => x.Nombre.Trim(), x => x.Id, StringComparer.OrdinalIgnoreCase);

            var actividadesDb = (await conn.QueryAsync<(int Id, string Clave, string Nombre)>(
                "SELECT id, clave, nombre FROM catalogo_actividades;", transaction: tx)).ToList();

            var actividadesMap = actividadesDb
                .ToDictionary(x => x.Clave.Trim(), x => x.Id, StringComparer.OrdinalIgnoreCase);

            var actividadesNombreMap = actividadesDb
                .ToDictionary(x => x.Clave.Trim(), x => x.Nombre.Trim(), StringComparer.OrdinalIgnoreCase);

            // Solo permitir categorías del catálogo oficial (cualquier otra cae a "Otros")
            foreach (var cat in request.Registros
                         .Select(r => NormalizarCategoriaOficial(r.Categoria))
                         .Distinct(StringComparer.OrdinalIgnoreCase))
            {
                if (!categoriasMap.ContainsKey(cat))
                {
                    var catId = await conn.ExecuteScalarAsync<int>(
                        "INSERT INTO categorias (nombre) VALUES (@Nombre) ON CONFLICT (nombre) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id;",
                        new { Nombre = cat },
                        tx);
                    categoriasMap[cat] = catId;
                }
            }

            foreach (var act in request.Registros
                         .SelectMany(r => NormalizarActividadesRegistro(r.Actividades))
                         .Distinct(StringComparer.OrdinalIgnoreCase))
            {
                var nombreEsperado = NombresActividadesEstandar.TryGetValue(act, out var nombreEstandar)
                    ? nombreEstandar
                    : act;

                if (!actividadesMap.ContainsKey(act))
                {
                    var actId = await conn.ExecuteScalarAsync<int>(
                        """
                        INSERT INTO catalogo_actividades (clave, nombre)
                        VALUES (@Clave, @Nombre)
                        ON CONFLICT (clave) DO UPDATE
                        SET nombre = CASE
                            WHEN UPPER(TRIM(catalogo_actividades.nombre)) = UPPER(TRIM(catalogo_actividades.clave))
                            THEN EXCLUDED.nombre
                            ELSE catalogo_actividades.nombre
                        END
                        RETURNING id;
                        """,
                        new { Clave = act, Nombre = nombreEsperado },
                        tx);
                    actividadesMap[act] = actId;
                    actividadesNombreMap[act] = nombreEsperado;
                }
                else if (NombresActividadesEstandar.ContainsKey(act) &&
                         actividadesNombreMap.TryGetValue(act, out var nombreActual) &&
                         string.Equals(nombreActual, act, StringComparison.OrdinalIgnoreCase))
                {
                    await conn.ExecuteAsync(
                        "UPDATE catalogo_actividades SET nombre = @Nombre WHERE id = @Id;",
                        new { Id = actividadesMap[act], Nombre = nombreEsperado },
                        tx);
                    actividadesNombreMap[act] = nombreEsperado;
                }
            }

            var count = request.Registros.Count;
            var fechas = new DateTime[count];
            var cuadrillaIds = new int?[count];
            var ubicaciones = new string[count];
            var solicitados = new string[count];
            var numerosOficio = new string?[count];
            var categoriaIds = new int[count];
            var mls = new decimal[count];
            var m2s = new decimal[count];
            var m3s = new decimal[count];
            var kgs = new decimal[count];
            decimal totalKg = 0m;

            for (int i = 0; i < count; i++)
            {
                var item = request.Registros[i];
                var catNombre = NormalizarCategoriaOficial(item.Categoria);
                var kgCalculado = item.M3 > 0 ? Math.Round(item.M3 * _factorKgPorM3, 2) : 0m;
                totalKg += kgCalculado;

                var fechaNormalizada = NormalizarFechaAlPeriodo(item.Fecha, anioFinal, mesFinal);

                fechas[i] = fechaNormalizada.ToDateTime(TimeOnly.MinValue);
                cuadrillaIds[i] = item.NoCuadrilla.HasValue && cuadrillasMap.TryGetValue(item.NoCuadrilla.Value, out var cId)
                    ? cId
                    : null;
                ubicaciones[i] = CompactarEspacios(item.Ubicacion);
                solicitados[i] = string.IsNullOrWhiteSpace(item.SolicitadoRaw) ? "Sin especificar" : CompactarEspacios(item.SolicitadoRaw);
                numerosOficio[i] = string.IsNullOrWhiteSpace(item.NumeroOficio) ? null : CompactarEspacios(item.NumeroOficio);
                categoriaIds[i] = categoriasMap[catNombre];
                mls[i] = item.Ml;
                m2s[i] = item.M2;
                m3s[i] = item.M3;
                kgs[i] = kgCalculado;
            }

            const string bulkInsertRegistrosSql = """
                INSERT INTO registros_operativos
                    (carga_id, fecha, cuadrilla_id, ubicacion, solicitado_raw, numero_oficio, categoria_id, ml, m2, m3, kg)
                SELECT
                    @CargaId,
                    CAST(u.fecha AS DATE),
                    u.cuadrilla_id,
                    u.ubicacion,
                    u.solicitado_raw,
                    u.numero_oficio,
                    u.categoria_id,
                    u.ml,
                    u.m2,
                    u.m3,
                    u.kg
                FROM UNNEST(
                    @Fechas,
                    @CuadrillaIds,
                    @Ubicaciones,
                    @Solicitados,
                    @NumerosOficio,
                    @CategoriaIds,
                    @Mls,
                    @M2s,
                    @M3s,
                    @Kgs
                ) AS u(fecha, cuadrilla_id, ubicacion, solicitado_raw, numero_oficio, categoria_id, ml, m2, m3, kg)
                RETURNING id;
                """;

            var registroIds = (await conn.QueryAsync<long>(bulkInsertRegistrosSql, new
            {
                CargaId = cargaId,
                Fechas = fechas,
                CuadrillaIds = cuadrillaIds,
                Ubicaciones = ubicaciones,
                Solicitados = solicitados,
                NumerosOficio = numerosOficio,
                CategoriaIds = categoriaIds,
                Mls = mls,
                M2s = m2s,
                M3s = m3s,
                Kgs = kgs
            }, tx)).ToList();

            var relRegIds = new List<long>();
            var relActIds = new List<int>();

            for (int i = 0; i < count; i++)
            {
                var regId = registroIds[i];
                foreach (var actRaw in NormalizarActividadesRegistro(request.Registros[i].Actividades))
                {
                    relRegIds.Add(regId);
                    relActIds.Add(actividadesMap[actRaw]);
                }
            }

            if (relRegIds.Count > 0)
            {
                const string bulkInsertActSql = """
                    INSERT INTO registro_actividades (registro_id, actividad_id)
                    SELECT * FROM UNNEST(@RegIds, @ActIds)
                    ON CONFLICT DO NOTHING;
                    """;

                await conn.ExecuteAsync(bulkInsertActSql, new
                {
                    RegIds = relRegIds.ToArray(),
                    ActIds = relActIds.ToArray()
                }, tx);
            }

            tx.Commit();
            _cache.InvalidateAll();

            _logger.LogInformation(
                "Usuario #{UsuarioId} confirmó carga #{CargaId} ({Mes:D2}/{Anio}, '{Archivo}', {Registros} registros, reemplazo={Reemplazo})",
                usuarioId, cargaId, mesFinal, anioFinal, request.NombreArchivo.Trim(), count, cargasEliminadas > 0);

            return new ConfirmarReporteResponse
            {
                CargaId = cargaId,
                Mes = mesFinal,
                Anio = anioFinal,
                NombreArchivo = request.NombreArchivo.Trim(),
                TotalRegistrosGuardados = count,
                TotalKgCalculado = totalKg,
                ReemplazoCargaPrevia = cargasEliminadas > 0
            };
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public async Task<IEnumerable<CargaMensualDto>> ListarCargasAsync(int? soloUsuarioId = null, int? ultimosDias = null)
    {
        const string sql = """
            SELECT
                cm.id,
                cm.mes,
                cm.anio,
                cm.nombre_archivo,
                cm.usuario_id,
                COALESCE(u.nombre_completo, 'Usuario #' || cm.usuario_id::TEXT) AS usuario_nombre,
                cm.fecha_carga,
                COUNT(ro.id)::BIGINT AS total_registros,
                COALESCE(SUM(ro.ml), 0) AS total_ml,
                COALESCE(SUM(ro.m2), 0) AS total_m2,
                COALESCE(SUM(ro.m3), 0) AS total_m3,
                COALESCE(SUM(ro.kg), 0) AS total_kg,
                sp.id AS sol_id,
                sp.motivo AS sol_motivo,
                sp.usuario_id AS sol_usuario_id,
                COALESCE(us.nombre_completo, 'Usuario #' || sp.usuario_id::TEXT) AS sol_usuario_nombre,
                sp.creado_en AS sol_creado_en
            FROM cargas_mensuales cm
            LEFT JOIN usuarios u ON u.id = cm.usuario_id
            LEFT JOIN registros_operativos ro ON ro.carga_id = cm.id
            LEFT JOIN solicitudes_eliminacion_carga sp
                ON sp.carga_id = cm.id AND sp.estado = 'Pendiente'
            LEFT JOIN usuarios us ON us.id = sp.usuario_id
            WHERE (CAST(@SoloUsuarioId AS INT) IS NULL OR cm.usuario_id = CAST(@SoloUsuarioId AS INT))
              AND (CAST(@FechaMinima AS TIMESTAMPTZ) IS NULL OR cm.fecha_carga >= CAST(@FechaMinima AS TIMESTAMPTZ))
            GROUP BY
                cm.id, cm.mes, cm.anio, cm.nombre_archivo, cm.usuario_id, u.nombre_completo, cm.fecha_carga,
                sp.id, sp.motivo, sp.usuario_id, us.nombre_completo, sp.creado_en
            ORDER BY cm.anio DESC, cm.mes DESC, cm.fecha_carga DESC;
            """;

        DateTime? fechaMinima = ultimosDias.HasValue
            ? DateTime.UtcNow.AddDays(-Math.Max(1, ultimosDias.Value))
            : null;

        using var conn = _db.CreateConnection();
        var rows = await conn.QueryAsync<CargaConSolicitudRow>(sql, new
        {
            SoloUsuarioId = soloUsuarioId,
            FechaMinima = fechaMinima
        });

        return rows.Select(r => new CargaMensualDto
        {
            Id = r.Id,
            Mes = r.Mes,
            Anio = r.Anio,
            NombreArchivo = r.NombreArchivo,
            UsuarioId = r.UsuarioId,
            UsuarioNombre = r.UsuarioNombre,
            FechaCarga = r.FechaCarga,
            TotalRegistros = r.TotalRegistros,
            TotalMl = r.TotalMl,
            TotalM2 = r.TotalM2,
            TotalM3 = r.TotalM3,
            TotalKg = r.TotalKg,
            SolicitudPendiente = r.SolId.HasValue
                ? new SolicitudEliminacionResumenDto
                {
                    Id = r.SolId.Value,
                    Motivo = r.SolMotivo ?? string.Empty,
                    UsuarioId = r.SolUsuarioId ?? 0,
                    UsuarioNombre = r.SolUsuarioNombre ?? string.Empty,
                    CreadoEn = r.SolCreadoEn ?? DateTime.UtcNow
                }
                : null
        }).ToList();
    }

    public async Task<EliminarCargaResponse?> EliminarCargaAsync(int cargaId, int actorUsuarioId)
    {
        using var conn = _db.CreateConnection();
        conn.Open();
        using var tx = conn.BeginTransaction();

        return await EliminarCargaAsync(cargaId, actorUsuarioId, conn, tx);
    }

    private async Task<EliminarCargaResponse?> EliminarCargaAsync(int cargaId, int actorUsuarioId,
        System.Data.IDbConnection conn, System.Data.IDbTransaction tx, int? solicitudId = null)
    {
        try
        {
            const string fetchSql = """
                SELECT
                    cm.id,
                    cm.mes,
                    cm.anio,
                    cm.nombre_archivo,
                    COUNT(ro.id)::BIGINT AS total_registros
                FROM cargas_mensuales cm
                LEFT JOIN registros_operativos ro ON ro.carga_id = cm.id
                WHERE cm.id = @CargaId
                GROUP BY cm.id, cm.mes, cm.anio, cm.nombre_archivo;
                """;

            var existente = await conn.QuerySingleOrDefaultAsync<CargaEliminarRow>(
                fetchSql,
                new { CargaId = cargaId },
                tx);

            if (existente is null)
            {
                tx.Rollback();
                return null;
            }

            await conn.ExecuteAsync(
                "SELECT pg_advisory_xact_lock(@LockKey);",
                new { LockKey = (existente.Anio * 100) + existente.Mes },
                tx);

            // Keep the same lock order as replacement and direct deletion: period first.
            if (solicitudId.HasValue)
            {
                var estado = await conn.QuerySingleOrDefaultAsync<string>(
                    "SELECT estado FROM solicitudes_eliminacion_carga WHERE id = @SolicitudId AND carga_id = @CargaId FOR UPDATE;",
                    new { SolicitudId = solicitudId.Value, CargaId = cargaId }, tx);
                if (estado is null) return null;
                if (estado != "Pendiente")
                    throw new SolicitudEliminacionConflictException("Esta solicitud ya fue atendida anteriormente.");
            }

            await conn.ExecuteAsync(
                "DELETE FROM cargas_mensuales WHERE id = @CargaId;",
                new { CargaId = cargaId },
                tx);

            tx.Commit();
            _cache.InvalidateAll();

            _logger.LogWarning(
                "Usuario #{ActorId} eliminó carga #{CargaId} ({Mes:D2}/{Anio}, '{Archivo}', {Registros} registros)",
                actorUsuarioId, existente.Id, existente.Mes, existente.Anio, existente.NombreArchivo, existente.TotalRegistros);

            return new EliminarCargaResponse
            {
                Id = existente.Id,
                Mes = existente.Mes,
                Anio = existente.Anio,
                NombreArchivo = existente.NombreArchivo,
                RegistrosEliminados = existente.TotalRegistros,
                Mensaje = $"Carga #{existente.Id} ({existente.Mes:D2}/{existente.Anio}) y sus {existente.TotalRegistros} registros fueron eliminados."
            };
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public async Task<SolicitudEliminacionCargaDto> SolicitarEliminacionAsync(
        int cargaId,
        int usuarioId,
        string motivo,
        int ventanaRecienteDias = 30)
    {
        using var conn = _db.CreateConnection();
        const string cargaSql = """
            SELECT cm.id, cm.mes, cm.anio, cm.nombre_archivo, cm.usuario_id, cm.fecha_carga
            FROM cargas_mensuales cm
            WHERE cm.id = @CargaId
            LIMIT 1;
            """;

        var carga = await conn.QueryFirstOrDefaultAsync<CargaPropiedadRow>(cargaSql, new { CargaId = cargaId });
        if (carga is null)
        {
            throw new KeyNotFoundException($"No se encontró la carga mensual #{cargaId}.");
        }

        if (carga.UsuarioId != usuarioId)
        {
            throw new UnauthorizedAccessException("Solo puedes solicitar la eliminación de tus propias cargas.");
        }

        var limiteFecha = DateTime.UtcNow.AddDays(-Math.Max(1, ventanaRecienteDias));
        if (carga.FechaCarga.ToUniversalTime() < limiteFecha)
        {
            throw new InvalidOperationException(
                $"Solo se pueden solicitar eliminaciones para cargas recientes (últimos {ventanaRecienteDias} días). Contacta al Desarrollador para cargas anteriores.");
        }

        const string insertSql = """
            INSERT INTO solicitudes_eliminacion_carga (carga_id, usuario_id, motivo, estado)
            VALUES (@CargaId, @UsuarioId, @Motivo, 'Pendiente')
            RETURNING id;
            """;

        int nuevaId;
        try
        {
            nuevaId = await conn.ExecuteScalarAsync<int>(insertSql, new
            {
                CargaId = cargaId,
                UsuarioId = usuarioId,
                Motivo = CompactarEspacios(motivo)
            });
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw new SolicitudEliminacionConflictException(
                "Ya existe una solicitud de eliminación pendiente para esta carga mensual.");
        }

        _logger.LogInformation(
            "Usuario #{UsuarioId} creó solicitud de eliminación #{SolicitudId} para carga #{CargaId} ({Mes:D2}/{Anio})",
            usuarioId, nuevaId, carga.Id, carga.Mes, carga.Anio);

        return await ObtenerSolicitudPorIdAsync(conn, nuevaId)
            ?? throw new InvalidOperationException("No se pudo recuperar la solicitud recién creada.");
    }

    public async Task<IEnumerable<SolicitudEliminacionCargaDto>> ListarSolicitudesEliminacionAsync(
        int? soloUsuarioId = null,
        bool soloPendientes = false)
    {
        const string sql = """
            SELECT
                s.id,
                s.carga_id,
                cm.mes,
                cm.anio,
                cm.nombre_archivo,
                s.usuario_id,
                COALESCE(u.nombre_completo, 'Usuario #' || s.usuario_id::TEXT) AS usuario_nombre,
                s.motivo,
                s.estado,
                s.creado_en,
                s.resuelto_por,
                ur.nombre_completo AS resuelto_por_nombre,
                s.resuelto_en,
                s.comentario_resolucion
            FROM solicitudes_eliminacion_carga s
            INNER JOIN cargas_mensuales cm ON cm.id = s.carga_id
            LEFT JOIN usuarios u ON u.id = s.usuario_id
            LEFT JOIN usuarios ur ON ur.id = s.resuelto_por
            WHERE (CAST(@SoloUsuarioId AS INT) IS NULL OR s.usuario_id = CAST(@SoloUsuarioId AS INT))
              AND (@SoloPendientes = FALSE OR s.estado = 'Pendiente')
            ORDER BY
                CASE WHEN s.estado = 'Pendiente' THEN 0 ELSE 1 END,
                s.creado_en DESC;
            """;

        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<SolicitudEliminacionCargaDto>(sql, new
        {
            SoloUsuarioId = soloUsuarioId,
            SoloPendientes = soloPendientes
        });
    }

    public async Task<EliminarCargaResponse?> AprobarSolicitudEliminacionAsync(int solicitudId, int desarrolladorId)
    {
        using var conn = _db.CreateConnection();
        conn.Open();
        using var tx = conn.BeginTransaction();

        try
        {
            // Bloquear fila de la solicitud dentro de la misma transacción para serializar con Rechazar
            var solicitud = await conn.QueryFirstOrDefaultAsync<(int CargaId, string Estado)?>(
                "SELECT carga_id, estado FROM solicitudes_eliminacion_carga WHERE id = @Id FOR UPDATE;",
                new { Id = solicitudId },
                tx);

            if (!solicitud.HasValue)
            {
                tx.Rollback();
                return null;
            }

            if (!string.Equals(solicitud.Value.Estado, "Pendiente", StringComparison.Ordinal))
            {
                throw new SolicitudEliminacionConflictException("Esta solicitud ya fue atendida anteriormente.");
            }

            const string fetchSql = """
                SELECT
                    cm.id,
                    cm.mes,
                    cm.anio,
                    cm.nombre_archivo,
                    COUNT(ro.id)::BIGINT AS total_registros
                FROM cargas_mensuales cm
                LEFT JOIN registros_operativos ro ON ro.carga_id = cm.id
                WHERE cm.id = @CargaId
                GROUP BY cm.id, cm.mes, cm.anio, cm.nombre_archivo;
                """;

            var existente = await conn.QuerySingleOrDefaultAsync<CargaEliminarRow>(
                fetchSql,
                new { CargaId = solicitud.Value.CargaId },
                tx);

            if (existente is null)
            {
                tx.Rollback();
                return null;
            }

            await conn.ExecuteAsync(
                "SELECT pg_advisory_xact_lock(@LockKey);",
                new { LockKey = (existente.Anio * 100) + existente.Mes },
                tx);

            await conn.ExecuteAsync(
                "DELETE FROM cargas_mensuales WHERE id = @CargaId;",
                new { CargaId = existente.Id },
                tx);

            tx.Commit();
            _cache.InvalidateAll();

            _logger.LogWarning(
                "Desarrollador #{DesarrolladorId} aprobó solicitud #{SolicitudId} y eliminó carga #{CargaId} ({Mes:D2}/{Anio}, '{Archivo}', {Registros} registros)",
                desarrolladorId, solicitudId, existente.Id, existente.Mes, existente.Anio, existente.NombreArchivo, existente.TotalRegistros);

            return new EliminarCargaResponse
            {
                Id = existente.Id,
                Mes = existente.Mes,
                Anio = existente.Anio,
                NombreArchivo = existente.NombreArchivo,
                RegistrosEliminados = existente.TotalRegistros,
                Mensaje = $"Solicitud aprobada: carga #{existente.Id} ({existente.Mes:D2}/{existente.Anio}) y sus {existente.TotalRegistros} registros fueron eliminados."
            };
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public async Task<SolicitudEliminacionCargaDto?> RechazarSolicitudEliminacionAsync(
        int solicitudId,
        int desarrolladorId,
        string? comentario)
    {
        using var conn = _db.CreateConnection();
        const string updateSql = """
            UPDATE solicitudes_eliminacion_carga
            SET estado = 'Rechazada',
                resuelto_por = @DesarrolladorId,
                resuelto_en = NOW(),
                comentario_resolucion = @Comentario
            WHERE id = @Id AND estado = 'Pendiente'
            RETURNING id;
            """;

        var updatedId = await conn.ExecuteScalarAsync<int?>(updateSql, new
        {
            Id = solicitudId,
            DesarrolladorId = desarrolladorId,
            Comentario = string.IsNullOrWhiteSpace(comentario) ? null : CompactarEspacios(comentario)
        });

        if (!updatedId.HasValue)
        {
            var exists = await conn.ExecuteScalarAsync<int?>(
                "SELECT id FROM solicitudes_eliminacion_carga WHERE id = @Id LIMIT 1;",
                new { Id = solicitudId });

            if (!exists.HasValue)
                return null;

            throw new SolicitudEliminacionConflictException("Esta solicitud ya fue atendida anteriormente.");
        }

        _logger.LogInformation(
            "Desarrollador #{DesarrolladorId} rechazó solicitud de eliminación #{SolicitudId}",
            desarrolladorId, solicitudId);

        return await ObtenerSolicitudPorIdAsync(conn, solicitudId);
    }

    private static async Task<SolicitudEliminacionCargaDto?> ObtenerSolicitudPorIdAsync(
        System.Data.IDbConnection conn,
        int solicitudId)
    {
        const string sql = """
            SELECT
                s.id,
                s.carga_id,
                cm.mes,
                cm.anio,
                cm.nombre_archivo,
                s.usuario_id,
                COALESCE(u.nombre_completo, 'Usuario #' || s.usuario_id::TEXT) AS usuario_nombre,
                s.motivo,
                s.estado,
                s.creado_en,
                s.resuelto_por,
                ur.nombre_completo AS resuelto_por_nombre,
                s.resuelto_en,
                s.comentario_resolucion
            FROM solicitudes_eliminacion_carga s
            INNER JOIN cargas_mensuales cm ON cm.id = s.carga_id
            LEFT JOIN usuarios u ON u.id = s.usuario_id
            LEFT JOIN usuarios ur ON ur.id = s.resuelto_por
            WHERE s.id = @Id
            LIMIT 1;
            """;

        return await conn.QueryFirstOrDefaultAsync<SolicitudEliminacionCargaDto>(sql, new { Id = solicitudId });
    }

    private sealed class CargaEliminarRow
    {
        public int Id { get; set; }
        public int Mes { get; set; }
        public int Anio { get; set; }
        public string NombreArchivo { get; set; } = string.Empty;
        public long TotalRegistros { get; set; }
    }

    private sealed class CargaPropiedadRow
    {
        public int Id { get; set; }
        public int Mes { get; set; }
        public int Anio { get; set; }
        public string NombreArchivo { get; set; } = string.Empty;
        public int UsuarioId { get; set; }
        public DateTime FechaCarga { get; set; }
    }

    private sealed class CargaConSolicitudRow
    {
        public int Id { get; set; }
        public int Mes { get; set; }
        public int Anio { get; set; }
        public string NombreArchivo { get; set; } = string.Empty;
        public int UsuarioId { get; set; }
        public string UsuarioNombre { get; set; } = string.Empty;
        public DateTime FechaCarga { get; set; }
        public long TotalRegistros { get; set; }
        public decimal TotalMl { get; set; }
        public decimal TotalM2 { get; set; }
        public decimal TotalM3 { get; set; }
        public decimal TotalKg { get; set; }
        public int? SolId { get; set; }
        public string? SolMotivo { get; set; }
        public int? SolUsuarioId { get; set; }
        public string? SolUsuarioNombre { get; set; }
        public DateTime? SolCreadoEn { get; set; }
    }

    private static string CompactarEspacios(string texto) =>
        EspaciosMultiplesRegex.Replace(texto.Trim(), " ");

    private static string QuitarAcentos(string texto)
    {
        var normalized = texto.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var c in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    private static DateOnly NormalizarFechaAlPeriodo(DateOnly fecha, int anio, int mes)
    {
        if (fecha.Year == anio && fecha.Month == mes)
        {
            return fecha;
        }

        var diaValido = Math.Min(fecha.Day, DateTime.DaysInMonth(anio, mes));
        return new DateOnly(anio, mes, diaValido);
    }
}

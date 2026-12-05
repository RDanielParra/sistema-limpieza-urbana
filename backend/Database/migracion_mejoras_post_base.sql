-- ============================================================================
-- Migración Post-Base — Sistema de Limpieza Urbana (Supabase / PostgreSQL)
-- Script 100% idempotente y ligero (pensado para Supabase Free 500 MB)
-- ============================================================================

BEGIN;

-- 1. Ampliar tabla usuarios (roles, restricciones de Analista y revocación JWT)
ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS fecha_inicio_permitida DATE NULL,
    ADD COLUMN IF NOT EXISTS fecha_fin_permitida DATE NULL,
    ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1;

-- Reemplazar constraint CHECK de rol (sea cual sea su nombre actual)
DO $$
DECLARE
    v_constraint_name TEXT;
BEGIN
    SELECT con.conname
    INTO v_constraint_name
    FROM pg_constraint con
    INNER JOIN pg_class rel ON rel.oid = con.conrelid
    INNER JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'usuarios'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%rol%';

    IF v_constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.usuarios DROP CONSTRAINT %I;', v_constraint_name);
    END IF;
END $$;

ALTER TABLE public.usuarios
    ADD CONSTRAINT usuarios_rol_check
    CHECK (rol IN ('Capturador', 'Analista', 'Coordinador', 'Jefatura', 'Desarrollador'));

-- Validar coherencia de fechas permitidas cuando ambas existen
ALTER TABLE public.usuarios
    DROP CONSTRAINT IF EXISTS usuarios_fechas_permitidas_check;

ALTER TABLE public.usuarios
    ADD CONSTRAINT usuarios_fechas_permitidas_check
    CHECK (
        fecha_inicio_permitida IS NULL
        OR fecha_fin_permitida IS NULL
        OR fecha_inicio_permitida <= fecha_fin_permitida
    );

-- 2. Tabla puente: categorías permitidas para rol Analista (peso < 50 KB)
CREATE TABLE IF NOT EXISTS public.usuario_categorias (
    usuario_id   INT NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    categoria_id INT NOT NULL REFERENCES public.categorias(id) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, categoria_id)
);

-- 3. Tabla de solicitudes de eliminación de carga (Capturador -> Desarrollador)
CREATE TABLE IF NOT EXISTS public.solicitudes_eliminacion_carga (
    id                    SERIAL PRIMARY KEY,
    carga_id              INT NOT NULL REFERENCES public.cargas_mensuales(id) ON DELETE CASCADE,
    usuario_id            INT NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    motivo                VARCHAR(500) NOT NULL,
    estado                VARCHAR(20) NOT NULL DEFAULT 'Pendiente'
                          CHECK (estado IN ('Pendiente', 'Rechazada')),
    creado_en             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resuelto_por          INT NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
    resuelto_en           TIMESTAMPTZ NULL,
    comentario_resolucion VARCHAR(300) NULL
);

-- Solo una solicitud Pendiente activa por carga
CREATE UNIQUE INDEX IF NOT EXISTS ux_solicitudes_eliminacion_pendiente_carga
    ON public.solicitudes_eliminacion_carga(carga_id)
    WHERE estado = 'Pendiente';

CREATE INDEX IF NOT EXISTS idx_solicitudes_eliminacion_usuario
    ON public.solicitudes_eliminacion_carga(usuario_id, creado_en DESC);

-- 4. Integridad e índices B-Tree ligeros (sin GIN pesados para ahorrar espacio)
CREATE UNIQUE INDEX IF NOT EXISTS ux_cargas_mensuales_anio_mes
    ON public.cargas_mensuales(anio, mes);

CREATE INDEX IF NOT EXISTS idx_cargas_mensuales_usuario_fecha
    ON public.cargas_mensuales(usuario_id, fecha_carga DESC);

CREATE INDEX IF NOT EXISTS idx_registros_fecha_id_desc
    ON public.registros_operativos(fecha DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_registros_fecha_categoria
    ON public.registros_operativos(fecha, categoria_id);

CREATE INDEX IF NOT EXISTS idx_registros_carga_id
    ON public.registros_operativos(carga_id);

CREATE INDEX IF NOT EXISTS idx_registros_cuadrilla_id
    ON public.registros_operativos(cuadrilla_id)
    WHERE cuadrilla_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_registros_numero_oficio
    ON public.registros_operativos(numero_oficio)
    WHERE numero_oficio IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_registro_actividades_act_reg
    ON public.registro_actividades(actividad_id, registro_id);

-- 5. Optimización de Stored Procedures de Estadísticas
--    Convierte (p_anio, p_mes) a rango indexable [v_inicio, v_fin] para usar
--    Index Range Scan sobre idx_registros_fecha_categoria en vez de Seq Scan.

CREATE OR REPLACE FUNCTION public.sp_estadisticas_totales(
    p_fecha_inicio  DATE DEFAULT NULL,
    p_fecha_fin     DATE DEFAULT NULL,
    p_mes           INT DEFAULT NULL,
    p_anio          INT DEFAULT NULL,
    p_categoria_ids INT[] DEFAULT NULL
)
RETURNS TABLE (
    total_registros BIGINT,
    ml              NUMERIC,
    m2              NUMERIC,
    m3              NUMERIC,
    kg              NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_inicio DATE := p_fecha_inicio;
    v_fin    DATE := p_fecha_fin;
    v_anio_inicio DATE;
    v_anio_fin    DATE;
BEGIN
    IF p_anio IS NOT NULL THEN
        IF p_mes IS NOT NULL THEN
            v_anio_inicio := make_date(p_anio, p_mes, 1);
            v_anio_fin    := (v_anio_inicio + INTERVAL '1 month - 1 day')::DATE;
        ELSE
            v_anio_inicio := make_date(p_anio, 1, 1);
            v_anio_fin    := make_date(p_anio, 12, 31);
        END IF;

        v_inicio := GREATEST(COALESCE(v_inicio, v_anio_inicio), v_anio_inicio);
        v_fin    := LEAST(COALESCE(v_fin, v_anio_fin), v_anio_fin);
    END IF;

    RETURN QUERY
    SELECT
        COUNT(*)::BIGINT AS total_registros,
        COALESCE(SUM(ro.ml), 0) AS ml,
        COALESCE(SUM(ro.m2), 0) AS m2,
        COALESCE(SUM(ro.m3), 0) AS m3,
        COALESCE(SUM(ro.kg), 0) AS kg
    FROM public.registros_operativos ro
    WHERE (v_inicio IS NULL OR ro.fecha >= v_inicio)
      AND (v_fin IS NULL OR ro.fecha <= v_fin)
      AND (p_anio IS NOT NULL OR p_mes IS NULL OR EXTRACT(MONTH FROM ro.fecha) = p_mes)
      AND (p_categoria_ids IS NULL OR ro.categoria_id = ANY(p_categoria_ids));
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_estadisticas_por_categoria(
    p_fecha_inicio  DATE DEFAULT NULL,
    p_fecha_fin     DATE DEFAULT NULL,
    p_mes           INT DEFAULT NULL,
    p_anio          INT DEFAULT NULL,
    p_categoria_ids INT[] DEFAULT NULL
)
RETURNS TABLE (
    categoria_id    INT,
    categoria       VARCHAR,
    total_registros BIGINT,
    ml              NUMERIC,
    m2              NUMERIC,
    m3              NUMERIC,
    kg              NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_inicio DATE := p_fecha_inicio;
    v_fin    DATE := p_fecha_fin;
    v_anio_inicio DATE;
    v_anio_fin    DATE;
BEGIN
    IF p_anio IS NOT NULL THEN
        IF p_mes IS NOT NULL THEN
            v_anio_inicio := make_date(p_anio, p_mes, 1);
            v_anio_fin    := (v_anio_inicio + INTERVAL '1 month - 1 day')::DATE;
        ELSE
            v_anio_inicio := make_date(p_anio, 1, 1);
            v_anio_fin    := make_date(p_anio, 12, 31);
        END IF;

        v_inicio := GREATEST(COALESCE(v_inicio, v_anio_inicio), v_anio_inicio);
        v_fin    := LEAST(COALESCE(v_fin, v_anio_fin), v_anio_fin);
    END IF;

    RETURN QUERY
    SELECT
        c.id AS categoria_id,
        c.nombre::VARCHAR AS categoria,
        COUNT(ro.id)::BIGINT AS total_registros,
        COALESCE(SUM(ro.ml), 0) AS ml,
        COALESCE(SUM(ro.m2), 0) AS m2,
        COALESCE(SUM(ro.m3), 0) AS m3,
        COALESCE(SUM(ro.kg), 0) AS kg
    FROM public.registros_operativos ro
    INNER JOIN public.categorias c ON c.id = ro.categoria_id
    WHERE (v_inicio IS NULL OR ro.fecha >= v_inicio)
      AND (v_fin IS NULL OR ro.fecha <= v_fin)
      AND (p_anio IS NOT NULL OR p_mes IS NULL OR EXTRACT(MONTH FROM ro.fecha) = p_mes)
      AND (p_categoria_ids IS NULL OR ro.categoria_id = ANY(p_categoria_ids))
    GROUP BY c.id, c.nombre
    ORDER BY kg DESC, total_registros DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_estadisticas_por_actividad(
    p_fecha_inicio  DATE DEFAULT NULL,
    p_fecha_fin     DATE DEFAULT NULL,
    p_mes           INT DEFAULT NULL,
    p_anio          INT DEFAULT NULL,
    p_categoria_ids INT[] DEFAULT NULL
)
RETURNS TABLE (
    actividad_id    INT,
    clave           VARCHAR,
    actividad       VARCHAR,
    total_registros BIGINT,
    ml              NUMERIC,
    m2              NUMERIC,
    m3              NUMERIC,
    kg              NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_inicio DATE := p_fecha_inicio;
    v_fin    DATE := p_fecha_fin;
    v_anio_inicio DATE;
    v_anio_fin    DATE;
BEGIN
    IF p_anio IS NOT NULL THEN
        IF p_mes IS NOT NULL THEN
            v_anio_inicio := make_date(p_anio, p_mes, 1);
            v_anio_fin    := (v_anio_inicio + INTERVAL '1 month - 1 day')::DATE;
        ELSE
            v_anio_inicio := make_date(p_anio, 1, 1);
            v_anio_fin    := make_date(p_anio, 12, 31);
        END IF;

        v_inicio := GREATEST(COALESCE(v_inicio, v_anio_inicio), v_anio_inicio);
        v_fin    := LEAST(COALESCE(v_fin, v_anio_fin), v_anio_fin);
    END IF;

    RETURN QUERY
    SELECT
        ca.id AS actividad_id,
        ca.clave::VARCHAR AS clave,
        ca.nombre::VARCHAR AS actividad,
        COUNT(DISTINCT ro.id)::BIGINT AS total_registros,
        COALESCE(SUM(ro.ml), 0) AS ml,
        COALESCE(SUM(ro.m2), 0) AS m2,
        COALESCE(SUM(ro.m3), 0) AS m3,
        COALESCE(SUM(ro.kg), 0) AS kg
    FROM public.registros_operativos ro
    INNER JOIN public.registro_actividades ra ON ra.registro_id = ro.id
    INNER JOIN public.catalogo_actividades ca ON ca.id = ra.actividad_id
    WHERE (v_inicio IS NULL OR ro.fecha >= v_inicio)
      AND (v_fin IS NULL OR ro.fecha <= v_fin)
      AND (p_anio IS NOT NULL OR p_mes IS NULL OR EXTRACT(MONTH FROM ro.fecha) = p_mes)
      AND (p_categoria_ids IS NULL OR ro.categoria_id = ANY(p_categoria_ids))
    GROUP BY ca.id, ca.clave, ca.nombre
    ORDER BY total_registros DESC, ca.nombre ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_estadisticas_series_fecha(
    p_fecha_inicio  DATE DEFAULT NULL,
    p_fecha_fin     DATE DEFAULT NULL,
    p_mes           INT DEFAULT NULL,
    p_anio          INT DEFAULT NULL,
    p_categoria_ids INT[] DEFAULT NULL
)
RETURNS TABLE (
    fecha_dt        TIMESTAMP,
    total_registros BIGINT,
    ml              NUMERIC,
    m2              NUMERIC,
    m3              NUMERIC,
    kg              NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_inicio DATE := p_fecha_inicio;
    v_fin    DATE := p_fecha_fin;
    v_anio_inicio DATE;
    v_anio_fin    DATE;
BEGIN
    IF p_anio IS NOT NULL THEN
        IF p_mes IS NOT NULL THEN
            v_anio_inicio := make_date(p_anio, p_mes, 1);
            v_anio_fin    := (v_anio_inicio + INTERVAL '1 month - 1 day')::DATE;
        ELSE
            v_anio_inicio := make_date(p_anio, 1, 1);
            v_anio_fin    := make_date(p_anio, 12, 31);
        END IF;

        v_inicio := GREATEST(COALESCE(v_inicio, v_anio_inicio), v_anio_inicio);
        v_fin    := LEAST(COALESCE(v_fin, v_anio_fin), v_anio_fin);
    END IF;

    RETURN QUERY
    SELECT
        ro.fecha::TIMESTAMP AS fecha_dt,
        COUNT(*)::BIGINT AS total_registros,
        COALESCE(SUM(ro.ml), 0) AS ml,
        COALESCE(SUM(ro.m2), 0) AS m2,
        COALESCE(SUM(ro.m3), 0) AS m3,
        COALESCE(SUM(ro.kg), 0) AS kg
    FROM public.registros_operativos ro
    WHERE (v_inicio IS NULL OR ro.fecha >= v_inicio)
      AND (v_fin IS NULL OR ro.fecha <= v_fin)
      AND (p_anio IS NOT NULL OR p_mes IS NULL OR EXTRACT(MONTH FROM ro.fecha) = p_mes)
      AND (p_categoria_ids IS NULL OR ro.categoria_id = ANY(p_categoria_ids))
    GROUP BY ro.fecha
    ORDER BY ro.fecha ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_estadisticas_series_mes(
    p_fecha_inicio  DATE DEFAULT NULL,
    p_fecha_fin     DATE DEFAULT NULL,
    p_mes           INT DEFAULT NULL,
    p_anio          INT DEFAULT NULL,
    p_categoria_ids INT[] DEFAULT NULL
)
RETURNS TABLE (
    anio            INT,
    mes             INT,
    periodo         TEXT,
    total_registros BIGINT,
    ml              NUMERIC,
    m2              NUMERIC,
    m3              NUMERIC,
    kg              NUMERIC
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_inicio DATE := p_fecha_inicio;
    v_fin    DATE := p_fecha_fin;
    v_anio_inicio DATE;
    v_anio_fin    DATE;
BEGIN
    IF p_anio IS NOT NULL THEN
        IF p_mes IS NOT NULL THEN
            v_anio_inicio := make_date(p_anio, p_mes, 1);
            v_anio_fin    := (v_anio_inicio + INTERVAL '1 month - 1 day')::DATE;
        ELSE
            v_anio_inicio := make_date(p_anio, 1, 1);
            v_anio_fin    := make_date(p_anio, 12, 31);
        END IF;

        v_inicio := GREATEST(COALESCE(v_inicio, v_anio_inicio), v_anio_inicio);
        v_fin    := LEAST(COALESCE(v_fin, v_anio_fin), v_anio_fin);
    END IF;

    RETURN QUERY
    SELECT
        EXTRACT(YEAR FROM ro.fecha)::INT AS anio,
        EXTRACT(MONTH FROM ro.fecha)::INT AS mes,
        TO_CHAR(DATE_TRUNC('month', ro.fecha), 'YYYY-MM') AS periodo,
        COUNT(*)::BIGINT AS total_registros,
        COALESCE(SUM(ro.ml), 0) AS ml,
        COALESCE(SUM(ro.m2), 0) AS m2,
        COALESCE(SUM(ro.m3), 0) AS m3,
        COALESCE(SUM(ro.kg), 0) AS kg
    FROM public.registros_operativos ro
    WHERE (v_inicio IS NULL OR ro.fecha >= v_inicio)
      AND (v_fin IS NULL OR ro.fecha <= v_fin)
      AND (p_anio IS NOT NULL OR p_mes IS NULL OR EXTRACT(MONTH FROM ro.fecha) = p_mes)
      AND (p_categoria_ids IS NULL OR ro.categoria_id = ANY(p_categoria_ids))
    GROUP BY 1, 2, 3
    ORDER BY 1 ASC, 2 ASC;
END;
$$;

-- 6. Endurecimiento RLS (bloquea acceso directo por PostgREST/anon key;
--    el backend .NET con conexión postgres sigue funcionando normalmente)
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuario_categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cargas_mensuales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.solicitudes_eliminacion_carga ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registros_operativos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registro_actividades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalogo_actividades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cuadrillas ENABLE ROW LEVEL SECURITY;

-- Nota: sp_listar_registros ya no es utilizada por el backend .NET (el buscador
-- consulta directamente con filtros extendidos por texto, cuadrilla y folio).
-- Si deseas limpiar espacio/funciones huérfanas, puedes descomentar:
-- DROP FUNCTION IF EXISTS public.sp_listar_registros(DATE, DATE, INT, INT, INT[], INT, INT);

COMMIT;

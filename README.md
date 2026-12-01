# Sistema de Gestión y Estadísticas — Limpieza de Calles y Descacharrización

**Gobierno Municipal de Nuevo Laredo (2024 – 2027)**  
**Secretaría de Servicios Públicos Primarios · Jefatura de Limpieza de Calles y Descacharrización**

Aplicación web full-stack (**SPA en React 19 + Web API en ASP.NET Core 10 + PostgreSQL en Supabase**) para la captura, validación y análisis estadístico de los reportes operativos diarios (`FR-09-06-03`) de las **15 cuadrillas** de limpieza urbana, automatizando el procesamiento de libros mensuales de Excel divididos en hojas diarias (`01` al `31`).

---

## Enlaces Desplegados

* **Frontend en Producción (Vercel):** https://nexxus-jet.vercel.app/
* **Backend API en Producción (Render):** https://sistema-limpieza-urbana.onrender.com/

> **Nota sobre arranque en frío (Render):** El backend está alojado en el plan gratuito de Render; tras más de 15 minutos de inactividad, la primera petición puede tardar entre 45 y 60 segundos mientras el contenedor vuelve a activarse. El frontend detecta automáticamente esta espera y muestra un aviso informativo durante el arranque.

---

## Stack Tecnológico

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router DOM, Recharts, Lucide React
* **Backend:** ASP.NET Core 10 Web API, Dapper, Npgsql, ExcelDataReader, JWT Bearer (`HS256`), BCrypt, Rate Limiting, Compresión HTTP (`Brotli` / `Gzip`), Swagger (habilitado únicamente en `Development`)
* **Base de Datos:** PostgreSQL 15+ en Supabase (modelo relacional normalizado, inserción masiva `UNNEST`, cascada transaccional `ON DELETE CASCADE` y 5 Stored Procedures analíticos)
* **Infraestructura y CI/CD:** Vercel (SPA + cabeceras CSP), Render (contenedor Docker), GitHub Actions (`.github/workflows/ci.yml`)

---

## Arquitectura del Proyecto

### Frontend (`frontend/src/modules/` — MVC Modular por Dominio)

El frontend se organiza en módulos funcionales desacoplados bajo el patrón **Modelo – Vista – Controlador (MVC)** combinado con **Reducers / Context**:

* **`core/`**: Infraestructura transversal: enrutador principal (`AppRouter`), guardas por rol (`ProtectedRoute`, `PublicOnlyRoute`), layout institucional (`AppLayout`), tema claro/oscuro (`ThemeProvider`) y cliente HTTP centralizado (`http.client.ts`) con inyección de Bearer JWT y manejo de expiración (`401`).
* **`auth/`**, **`reportes/`**, **`estadisticas/`**, **`usuarios/`**: Cada módulo encapsula su propia estructura:
  * **`models/`**: Contratos TypeScript alineados con los DTOs de la Web API y permisos por rol.
  * **`services/`**: Consumo tipado de endpoints REST mediante `http.client.ts`.
  * **`reducers/` + `context/` + `hooks/`**: Controladores desacoplados de la UI usando hooks nativos de React 19 (`useReducer`, `useContext`, `useActionState`, `useRef`) para autenticación, carga/edición de reportes, filtros analíticos, comparativas y buscador paginado.
  * **`views/`**: Componentes declarativos con la paleta oficial (**guindo, dorado, carbón y marfil**), soporte completo de **modo claro y modo oscuro**, y optimización de renderizado con `React.memo` en tablas extensas.

### Backend (`backend/` — Arquitectura en Capas)

API REST estructurada en pipeline de seguridad (`Program.cs`), controladores, servicios de dominio, capa de acceso a datos (`IDbConnectionFactory` / `NpgsqlConnectionFactory` + `Dapper`) y DTOs validados:

| Módulo | Endpoints principales | Roles autorizados |
| :--- | :--- | :--- |
| **Autenticación** | `POST /api/auth/login`, `GET /api/auth/me` | Público / Autenticado |
| **Reportes** | `POST /api/reportes/previsualizar`, `POST /api/reportes/confirmar` | `Capturador`, `Desarrollador` |
| **Historial de cargas** | `GET /api/reportes/cargas` | `Capturador`, `Coordinador`, `Desarrollador` |
| **Estadísticas** | `GET /api/estadisticas`, `GET /api/estadisticas/categorias`, `GET /api/estadisticas/registros` | `Coordinador`, `Desarrollador` |
| **Usuarios** | `GET /api/usuarios`, `POST /api/usuarios`, `PUT /api/usuarios/{id}`, `PATCH /api/usuarios/{id}/estado` | `Desarrollador` |

---

## Roles y Permisos del Sistema

La autenticación se realiza mediante **`nombre_usuario` (`username`)** y contraseña hasheada con **BCrypt**, emitiendo tokens **JWT** con verificación activa en base de datos cacheada en memoria (`IMemoryCache`) para revocar el acceso de inmediato al desactivar una cuenta.

| Rol | Módulos permitidos | Descripción |
| :--- | :--- | :--- |
| **Desarrollador** | Capturar Reportes, Estadísticas, Usuarios | Acceso total a la ingesta de reportes, analítica ejecutiva y administración completa de cuentas (alta, edición y activación/desactivación, con protección contra auto-edición y auto-desactivación). |
| **Coordinador** | Estadísticas | Consulta KPIs acumulados, gráficas por categoría y actividad, series temporales, comparativas entre periodos, historial de cargas y buscador paginado de registros. |
| **Capturador** | Capturar Reportes | Sube libros mensuales de Excel (`.xlsx` / `.xls`), revisa/edita los registros extraídos por día y confirma su persistencia o actualización mensual. |

---

## Flujo de Procesamiento de Reportes

1. **Validación del archivo:** El usuario con rol *Capturador* o *Desarrollador* adjunta el libro mensual (`FR-09-06-03`). El backend verifica límite de tamaño (**10 MB**), extensión y firma binaria (*magic bytes* `PK` para `.xlsx` y `OLE2` para `.xls`).
2. **Extracción, corte y clasificación automática:** `ExcelPreviewService` recorre las hojas diarias (`01` a `31`) ignorando hojas resumen (`Mensual`, `Tablas`), detecta variantes de fecha en el encabezado, detiene la lectura inmediatamente al encontrar filas de cierre (`Total`, `Totales`, `Subtotal` o bloque resumen inferior), extrae cuadrilla, ubicación, actividades marcadas (`BM`, `CZ`, `PB`, `LB`, `LE`, `LT`, `LR`/`LM`/`LA`), número de oficio y volúmenes (`ml`, `m²`, `m³`), recalcula siempre el peso en servidor (`kg = m³ × (1650 / 14) ≈ 117.8571 kg/m³`) y clasifica cada fila en **9 categorías**:
   * `Recorrido Diario`, `CIGA`, `OFICIO`, `Escuelas`, `Panteones`, `Puentes`, `Descacharrizacion`, `Feria / Expomex` y `Otros`.
3. **Previsualización y ajuste interactivo:** El frontend presenta los registros organizados por día para filtrar, corregir datos en línea y verificar totales antes de guardar.
4. **Confirmación masiva y reemplazo mensual atómico:** `ReportesPersistenceService` ejecuta una transacción **ACID** con bloqueo asesor por periodo (`pg_advisory_xact_lock`) e inserción masiva mediante **`UNNEST`** (reduciendo miles de inserciones individuales a solo 2 operaciones masivas). Si el mes/año ya tenía una carga previa, reemplaza atómicamente sus registros (`ON DELETE CASCADE`) para permitir cargas parciales a mitad de mes y recargas posteriores con días adicionales o correcciones, aplicando `ROLLBACK` automático si ocurre cualquier error.

---

## Estado del Proyecto

Todos los módulos del sistema se encuentran **completados, integrados y desplegados en producción**:

* **Autenticación y Seguridad:** Login real con JWT + BCrypt, revocación inmediata de usuarios inactivos vía `IMemoryCache`, Rate Limiting por endpoint (`login`, `reportes`, global), consultas 100% parametrizadas y cabeceras HTTP seguras (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
* **Módulo de Captura de Reportes:** Carga y previsualización de libros Excel reales (2021–2026), edición en tabla optimizada, reemplazo mensual transaccional, banner de subida en segundo plano e historial de cargas.
* **Módulo de Estadísticas:** Tarjetas KPI (`ml`, `m²`, `m³`, `kg`, total de registros), gráficas interactivas en Recharts (por categoría, actividad y serie temporal), comparativa entre dos periodos en un round-trip (`QueryMultipleAsync`) y buscador paginado en servidor por ubicación, solicitante, oficio o cuadrilla con sumatorias exactas.
* **Módulo de Usuarios:** Listado, creación, edición (con cambio opcional de contraseña) y activación/desactivación de cuentas.

---

## Flujo de Trabajo en Git y CI/CD

El repositorio aplica la estrategia **GitFlow** con integración y despliegue continuos:

* `main`: Rama de producción estable (despliegue automático en **Vercel** y **Render**).
* `develop`: Rama de integración previa a producción.
* `feature/*` y `fix/*`: Ramas de trabajo para nuevas funcionalidades, correcciones y mejoras.

Cada `push` y `Pull Request` hacia `develop` o `main` ejecuta el pipeline de **GitHub Actions** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), validando en paralelo:
1. **`build-backend`**: Restauración y compilación en modo `Release` de la API en `.NET 10`.
2. **`build-frontend`**: Instalación limpia (`npm ci`) y compilación de producción (`npm run build` con TypeScript + Vite).

---

## Ejecución Local

### Prerrequisitos

* [.NET SDK 10.0](https://dotnet.microsoft.com/) o superior
* [Node.js 20](https://nodejs.org/) o superior
* Instancia PostgreSQL activa en [Supabase](https://supabase.com/) con el esquema y procedimientos almacenados cargados

### 1. Clonar el repositorio

```bash
git clone https://github.com/RDanielParra/sistema-limpieza-urbana.git
cd sistema-limpieza-urbana
```

### 2. Configurar y ejecutar el Backend (.NET 10)

Las credenciales de conexión y la clave de firma JWT se configuran fuera del repositorio mediante **User Secrets** en desarrollo (y variables de entorno en Render):

```bash
cd backend
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:SupabaseConnection" "Host=aws-1-us-west-2.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.TU_PROYECTO;Password=TU_PASSWORD;SSL Mode=Require;Trust Server Certificate=true;"
dotnet user-secrets set "Jwt:Key" "TU_CLAVE_SECRETA_DE_AL_MENOS_32_CARACTERES"
dotnet restore
dotnet run
```

Por defecto (`Properties/launchSettings.json`), la API escuchará en `http://localhost:5217` y la interfaz de pruebas Swagger estará disponible en `http://localhost:5217/swagger`.

### 3. Configurar y ejecutar el Frontend (React 19 + Vite)

En una nueva terminal:

```bash
cd frontend
cp .env.example .env
# Ajusta VITE_API_URL en .env apuntando al puerto local del backend:
# VITE_API_URL=http://localhost:5217/api
npm install
npm run dev
```

La aplicación web estará disponible en `http://localhost:5173`.

---

## Equipo y Responsabilidades

* **Reynaldo Daniel Reyes Parra:** Desarrollo Frontend y Administración del Repositorio de GitHub
* **Hiram García Guerra:** Desarrollo Backend y Base de Datos

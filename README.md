# Sistema de Gestión y Estadísticas — Limpieza de Calles y Descacharrización

**Gobierno Municipal de Nuevo Laredo (2024 – 2027)**  
**Secretaría de Servicios Públicos Primarios · Jefatura de Limpieza de Calles y Descacharrización**

Aplicación web full-stack (SPA + Web API) para la captura, validación y análisis estadístico de los reportes operativos diarios de las 15 cuadrillas de limpieza urbana, automatizando el procesamiento de libros mensuales de Excel divididos en hojas por día.

---

## Enlaces Desplegados

* **Frontend (Producción - Vercel):** https://nexxus-jet.vercel.app/
* **Backend API (Producción - Render):** https://sistema-limpieza-urbana.onrender.com/

> **Nota:** El backend está alojado en el plan gratuito de Render; si permanece inactivo por más de 15 minutos, la primera petición puede tardar entre 45 y 60 segundos mientras el contenedor vuelve a activarse.

---

## Stack Tecnológico

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router DOM, Recharts, Lucide React
* **Backend:** ASP.NET Core 10 Web API, Dapper, Npgsql, ExcelDataReader, JWT Bearer, BCrypt, Swagger (Swashbuckle)
* **Base de Datos:** PostgreSQL (Supabase)
* **Infraestructura y CI/CD:** Docker (Render), Vercel, GitHub Actions

---

## Arquitectura del Proyecto

### Frontend (SPA con patrón MVC)
El frontend se organiza bajo el patrón **Modelo – Vista – Controlador (MVC)** dentro de `frontend/src/`:

* **`models/`**: Contratos de datos TypeScript alineados con los DTOs del backend (`auth`, `usuario`, `reporte`, `estadisticas`, `api`, `theme`), reglas de permisos por rol y servicios de acceso a datos.
* **`controllers/`**: Lógica de estado y coordinación entre modelos y vistas haciendo uso de los hooks nativos de React 19:
  * `useReducer` y `useContext` para el estado global de autenticación/sesión (`AuthProvider`) y tema claro/oscuro (`ThemeProvider`).
  * `useActionState` y `useRef` para el manejo declarativo del formulario de inicio de sesión, validación, estado de carga y control de foco.
* **`views/`**: Componentes de interfaz institucionales con la paleta **guindo, blanco, gris oscuro y dorado**, soporte para **modo claro y modo oscuro**, e identidad oficial del Gobierno de Nuevo Laredo.
* **`router/`**: Enrutamiento SPA con `react-router-dom` y guardas de acceso (`ProtectedRoute`, `PublicOnlyRoute`) que restringen cada ruta según el rol autenticado.

### Backend (ASP.NET Core 10 Web API)
API REST organizada en controladores, DTOs y servicios con autenticación **JWT** y autorización basada en roles:

| Módulo | Endpoints principales | Roles autorizados |
| :--- | :--- | :--- |
| **Autenticación** | `POST /api/auth/login`, `GET /api/auth/me` | Público / Autenticado |
| **Reportes** | `POST /api/reportes/previsualizar`, `POST /api/reportes/confirmar` | `Capturador`, `Desarrollador` |
| **Historial de cargas** | `GET /api/reportes/cargas` | `Capturador`, `Coordinador`, `Desarrollador` |
| **Estadísticas** | `GET /api/estadisticas`, `GET /api/estadisticas/categorias`, `GET /api/estadisticas/registros` | `Coordinador`, `Desarrollador` |
| **Usuarios** | `GET /api/usuarios`, `POST /api/usuarios`, `PATCH /api/usuarios/{id}/estado` | `Desarrollador` |

---

## Roles y Permisos del Sistema

| Rol | Módulos permitidos | Descripción |
| :--- | :--- | :--- |
| **Desarrollador** | Capturar Reportes, Estadísticas, Usuarios | Acceso total a la carga de reportes, análisis estadístico y administración de cuentas. |
| **Coordinador** | Estadísticas | Consulta indicadores acumulados, desgloses por categoría (`Recorrido Diario`, `CIGA`, `OFICIO`, entre otras), actividad y series temporales filtradas por fecha, mes o año. |
| **Capturador** | Capturar Reportes | Carga el archivo mensual de Excel (`.xlsx` / `.xls`), valida y edita los registros extraídos y confirma su guardado definitivo. |

---

## Flujo de Procesamiento de Reportes

1. **Carga del archivo:** El usuario con rol *Capturador* o *Desarrollador* selecciona el libro de Excel mensual desde el frontend.
2. **Extracción y cálculo en Backend:** La API en .NET 10 lee las hojas diarias (días `1` a `31`) mediante `ExcelDataReader`, extrae fecha, cuadrilla, ubicación, actividades marcadas (`✓`), clasificación de solicitud, número de oficio y cantidades (`ml`, `m²`, `m³`), calculando siempre los kilogramos (`kg`) a partir de los metros cúbicos (`m³`) con el factor configurado (`1650 / 14 ≈ 117.8571 kg/m³`).
3. **Validación y confirmación masiva:** El frontend permite revisar y ajustar los registros antes de confirmar la carga mensual para su almacenamiento en PostgreSQL (Supabase).

---

## Estado Actual del Desarrollo

* **Backend:** Autenticación JWT, administración de usuarios, previsualización de Excel, confirmación masiva, historial de cargas y endpoints de estadísticas implementados.
* **Frontend:** Arquitectura MVC, paleta institucional con modo claro/oscuro, inicio de sesión (actualmente en modo simulación antes de enlazarlo con la API) y enrutamiento SPA protegido por roles implementados. Próximas etapas: vistas completas de **Capturar Reportes**, **Estadísticas** y **Usuarios**, seguidas de la integración final con el backend.

---

## Flujo de Trabajo en Git y CI/CD

El repositorio sigue la estrategia **GitFlow** con integración continua automatizada:

* `main`: Rama de producción estable (despliegue automático en Vercel y Render).
* `develop`: Rama de integración de cambios.
* `feature/*`: Ramas individuales para el desarrollo de nuevas funcionalidades.

Todas las integraciones se realizan mediante **Pull Requests** (`feature/*` → `develop` y `develop` → `main`), validando automáticamente la compilación del frontend y del backend mediante **GitHub Actions** (`.github/workflows/ci.yml`).

---

## Ejecución Local

### Prerrequisitos

* [.NET SDK 10.0](https://dotnet.microsoft.com/) o superior
* [Node.js 20](https://nodejs.org/) o superior
* Instancia activa en [Supabase](https://supabase.com/) (PostgreSQL)

### 1. Clonar el repositorio

```bash
git clone https://github.com/RDanielParra/sistema-limpieza-urbana.git
cd sistema-limpieza-urbana
```

### 2. Configurar y ejecutar el Backend (.NET 10)

Las cadenas de conexión y la clave JWT se gestionan fuera del repositorio mediante **User Secrets** en desarrollo y variables de entorno en producción:

```bash
cd backend
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:SupabaseConnection" "Host=aws-1-us-west-2.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.TU_PROYECTO;Password=TU_PASSWORD;SSL Mode=Require;Trust Server Certificate=true;"
dotnet user-secrets set "Jwt:Key" "TU_CLAVE_SECRETA_DE_AL_MENOS_32_CARACTERES"
dotnet restore
dotnet run
```

La documentación local de la API estará disponible en `http://localhost:PUERTO/swagger` (según el puerto indicado en consola).

### 3. Configurar y ejecutar el Frontend (React + Vite)

En una nueva terminal:

```bash
cd frontend
cp .env.example .env
# Edita .env y configura VITE_API_URL=http://localhost:PUERTO/api
npm install
npm run dev
```

La aplicación web estará disponible en `http://localhost:5173`.

---

## Equipo y Responsabilidades

* **Reynaldo Daniel Reyes Parra:** Desarrollo Frontend y Administración del Repositorio de GitHub
* **Hiram García Guerra:** Desarrollo Backend y Base de Datos

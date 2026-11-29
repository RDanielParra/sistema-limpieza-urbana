# Plan de Seguridad y Escalabilidad

**Proyecto:** Sistema de Gestión y Estadísticas — Limpieza de Calles y Descacharrización  
**Escenario objetivo:** ~40 registros/día × 5 días × 4 semanas = **~800–1,000 registros por mes** (~10,000/año y **30,000–55,000+ registros** en varios años), expuesto en internet público (Vercel + Render + Supabase).

---

# PARTE 1: SEGURIDAD (Protección contra usuarios maliciosos)

> **Principio clave:** Cualquier validación que exista solo en el frontend (React) puede saltarse en segundos con DevTools, Postman o `curl`. Toda regla crítica de seguridad debe vivir y aplicarse en el **Backend**.

## Lo que YA está bien protegido
- **Prevención de SQL Injection:** El backend usa Dapper con parámetros y stored procedures (sin concatenar strings del usuario en SQL).
- **Prevención de XSS básica:** React escapa el contenido renderizado en JSX (no se usa `dangerouslySetInnerHTML`, `innerHTML` ni `eval`).
- **Contraseñas hasheadas:** Se utiliza `BCrypt` en el backend (nunca texto plano en BD).
- **Autorización por rol en servidor:** `[Authorize(Roles = "...")]` en los controladores impide que alguien altere el rol en el navegador para consumir endpoints prohibidos.
- **Recálculo de negocio en servidor:** `kg` siempre se recalcula desde `m3` en backend, ignorando manipulación del cliente.

---

## Checklist de Seguridad Pendiente

### Prioridad CRÍTICA (Obligatorio antes de producción)

- [ ] **1. Eliminar modo mock y contraseñas de prueba en Frontend**
  - *Dónde:* `frontend/src/modules/auth/services/auth.service.ts`, `frontend/src/modules/usuarios/services/usuarios.service.ts`
  - *Riesgo actual:* Las contraseñas de prueba (`dev123`, `coord123`, `cap123`) están en el código JS enviado al navegador y el login valida contra `localStorage`.
  - *Solución:* Conectar contra la API real y borrar `SEED_MOCK_USERS` y almacenamiento mock.

- [ ] **2. Acotar `limite` y `offset` en `GET /api/estadisticas/registros`**
  - *Dónde:* `backend/Controllers/EstadisticasController.cs`
  - *Riesgo actual:* Un usuario autenticado puede pedir `?limite=999999999` directamente a la API, obligando a PostgreSQL y Render a devolver toda la tabla y tumbar el servidor por memoria (DoS).
  - *Solución:* Forzar rango válido, ej. `limite = Math.Clamp(limite, 1, 100)` y `offset = Math.Max(0, offset)` (o responder `400 BadRequest` si excede el máximo).

- [ ] **3. Limitar tamaño de archivo Excel y proteger contra archivos maliciosos ("Excel/Zip Bombs")**
  - *Dónde:* `backend/Controllers/ReportesController.cs`, `backend/Services/ExcelPreviewService.cs`
  - *Riesgo actual:* Solo se valida extensión `.xlsx/.xls` y `Length > 0`. Un archivo corrupto o un `.xlsx` comprimido malicioso puede agotar la RAM de Render.
  - *Solución:*
    - Limitar peso del archivo con `[RequestSizeLimit(10_485_760)]` (ej. máx. 10 MB) y validar `archivo.Length <= maxBytes`.
    - Validar firma binaria (magic bytes: `PK` para `.xlsx`, OLE2 `D0 CF 11 E0` para `.xls`).
    - Poner tope máximo de filas procesadas por hoja y por libro (ej. máx. 5,000 filas por carga) y capturar excepciones de `ExcelDataReader` devolviendo `400 BadRequest` controlado.

- [ ] **4. Poner límites de volumen y longitud en `POST /api/reportes/confirmar`**
  - *Dónde:* `backend/DTOs/ReporteConfirmarDtos.cs`, `backend/Services/ReportesPersistenceService.cs`
  - *Riesgo actual:* No existe tope máximo de filas en `Registros`, `Ubicacion` no tiene `[MaxLength]`, y `Actividades` no tiene límite de cantidad ni de longitud por elemento (alguien puede inyectar payloads gigantes o miles de claves basura en `catalogo_actividades`).
  - *Solución:*
    - `[MaxLength(3000)]` en la lista `Registros` (ajustable según máximo mensual real).
    - `[MaxLength(500)]` en `Ubicacion`.
    - Validar máximo ~15 actividades por fila y longitud máxima por actividad (ej. 80 caracteres).

- [ ] **5. Implementar Rate Limiting en el Backend**
  - *Dónde:* `backend/Program.cs` (`AddRateLimiter` nativo de ASP.NET Core)
  - *Riesgo actual:* Sin límite de peticiones, un atacante puede hacer fuerza bruta contra `POST /api/auth/login` o saturar `POST /api/reportes/previsualizar`.
  - *Solución:*
    - Política estricta en `/api/auth/login` (ej. máx. 5–10 intentos por minuto por IP).
    - Política moderada en `/api/reportes/previsualizar` y `/confirmar` (ej. máx. 10–15 peticiones/minuto).
    - Política general razonable en el resto de endpoints.

- [ ] **6. Verificar estado `activo` real en BD (revocación efectiva de cuentas desactivadas)**
  - *Dónde:* `backend/Controllers/AuthController.cs` y middleware/evento `OnTokenValidated` en `Program.cs`
  - *Riesgo actual:* Si se desactiva un usuario con sesión abierta, su JWT sigue siendo válido hasta por **8 horas** porque el backend solo revisa la firma del token y no consulta la BD.
  - *Solución:* Validar en BD que el usuario siga `activo = true` (al menos en `GET /api/auth/me` y en `JwtBearerEvents.OnTokenValidated`, idealmente con caché corto de 30–60s para no sobrecargar Supabase) y/o reducir la vigencia del JWT.

- [ ] **7. Desactivar Swagger en producción**
  - *Dónde:* `backend/Program.cs`
  - *Riesgo actual:* `UseSwagger()` y `UseSwaggerUI()` están activos en producción (Render), exponiendo públicamente toda la documentación e interfaz de pruebas de la API.
  - *Solución:* Envolver en `if (app.Environment.IsDevelopment())`.

---

### Prioridad ALTA (Muy recomendable antes de abrir a todos los usuarios)

- [ ] **8. Middleware global de manejo de excepciones en Backend**
  - *Dónde:* `backend/Program.cs`
  - *Riesgo:* Excepciones no controladas pueden filtrar detalles internos o romper el formato JSON esperado.
  - *Solución:* Configurar `UseExceptionHandler` para devolver siempre `500` con `{ "mensaje": "Ocurrió un error interno al procesar la solicitud." }` y registrar el detalle completo solo en logs del servidor.

- [ ] **9. Bloquear auto-desactivación y auto-edición en `UsuariosController`**
  - *Dónde:* `backend/Controllers/UsuariosController.cs`
  - *Solución:* Comparar el `id` de la ruta contra `ClaimTypes.NameIdentifier` del JWT y rechazar con `400 BadRequest` si coinciden.

- [ ] **10. Cabeceras de seguridad HTTP (Headers)**
  - *Dónde:* `frontend/vercel.json` (Vercel) y middleware de headers en `backend/Program.cs`
  - *Solución:* Agregar `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` (HSTS) y una `Content-Security-Policy` (CSP) acorde a los dominios de Vercel y Render.
  - *Estado parcial:* `[x]` Frontend/Vercel configurado en `frontend/vercel.json` (con `frontend/public/theme-init.js` para CSP sin `'unsafe-inline'` en scripts y `connect-src` acotado a `https://sistema-limpieza-urbana.onrender.com`). `[ ]` Pendiente middleware de cabeceras en `backend/Program.cs`.

- [ ] **11. Evaluar almacenamiento del JWT (Cookies `HttpOnly` vs `localStorage`)**
  - *Estado actual:* `localStorage` funciona bien siempre que no exista XSS y el token tenga expiración controlada, pero es accesible por JavaScript/extensiones del navegador.
  - *Mejora opcional (nivel más alto de seguridad):* Migrar el token a cookie `HttpOnly; Secure; SameSite=None` (o `SameSite=Lax` si comparten dominio) manejada desde el backend, agregando protección CSRF si se usa cookie.

---

# PARTE 2: ESCALABILIDAD Y RENDIMIENTO

## Proyección de volumen
| Horizonte | Registros estimados | Dónde impacta |
| :--- | :--- | :--- |
| **1 día** | ~40 filas | Vista por día en Capturar Reportes |
| **1 mes (1 Excel)** | **~800 – 1,000 filas** | `ReportesPreviewTable` (DOM editable) + `POST /previsualizar` + `POST /confirmar` |
| **1 año** | ~10,000 filas | Gráficas y tablas de Estadísticas + consultas SQL |
| **3 – 5 años** | **~30,000 – 55,000+ filas** | Stored procedures de Estadísticas, índices en BD y paginación |

---

## Checklist de Escalabilidad — Frontend

### Prioridad CRÍTICA

- [x] **1. Optimizar `ReportesPreviewTable.tsx` para ~800–1,000 filas mensuales**
  - *Cuello de botella actual:*
    - Inicia en la pestaña `"Todos"` (`selectedSheet = 'ALL'`), renderizando **todas las filas del mes** (~15,000 nodos interactivos en el DOM).
    - Cada tecla en cualquier `input` dispara `UPDATE_ROW` y re-renderiza la tabla completa porque las filas no están memoizadas.
  - *Soluciones concretas (combinar según comodidad):*
    1. **Abrir por defecto en el primer día disponible (`Día 1`, ~40 filas)** en lugar de `"Todos"` (o paginar `"Todos"` de 50 en 50 filas).
    2. **Extraer cada fila a un componente `React.memo(ReportesPreviewRow)`** con callbacks estables (`useCallback`), evitando que editar la fila 1 re-renderice las otras 999 filas.
    3. **Virtualización** (ej. `@tanstack/react-virtual`) si desean mantener scroll continuo en `"Todos"` con 1,000+ filas sin paginación.
    4. *(Opcional)* Usar estado local/commit en `onBlur` o `useDeferredValue` para el input de búsqueda en la tabla de previsualización.

- [x] **2. Construir `/estadisticas` estrictamente con paginación y agregación en servidor**
  - *Reglas de diseño obligatorias al implementar la vista:*
    - **Nunca** cargar todos los registros sin paginar: usar siempre `GET /api/estadisticas/registros` con `limite` fijo (25 o 50) y `offset`.
    - Usar los resúmenes ya agregados de `GET /api/estadisticas` (`totales`, `porCategoria`, `porActividad`, `seriesPorFecha`, `seriesPorMes`).
    - **Gráficas con rangos largos (1+ años):** Cuando `seriesPorFecha` tenga demasiados puntos (ej. > 90 días), graficar `seriesPorMes` por defecto para mantener fluidez en Recharts.
    - Aplicar **debounce** y cancelación (`AbortController`) al cambiar filtros para no acumular peticiones simultáneas al servidor.

---

## Checklist de Escalabilidad — Backend y Base de Datos

### Prioridad ALTA

- [ ] **1. Verificar índices en PostgreSQL (Supabase)**
  - Asegurar índices en columnas de filtrado y `JOIN` frecuente para que las consultas sigan respondiendo en milisegundos con 50,000+ filas:
    - `registros_operativos(fecha)`
    - `registros_operativos(categoria_id)`
    - `registros_operativos(carga_id)`
    - `registro_actividades(registro_id, actividad_id)` y `registro_actividades(actividad_id)`
    - `cargas_mensuales(anio, mes)`

- [ ] **2. Paralelizar o optimizar consultas en `EstadisticasService.ObtenerEstadisticasAsync`**
  - *Situación actual:* Ejecuta 5 stored procedures secuencialmente en la misma conexión (`totales`, `porCategoria`, `porActividad`, `seriesFecha`, `seriesMes`). Con pocos datos es rápido, pero con 50,000+ registros y latencia de red entre Render y Supabase, 5 viajes secuenciales suman tiempo.
  - *Mejora:* Revisar con `EXPLAIN ANALYZE` los stored procedures y, si se nota lentitud al crecer los datos, consolidar en menos viajes (o usar vistas materializadas / caché corto de resultados por filtro).

- [x] **3. Devolver total de registros en paginación (`GET /api/estadisticas/registros`)**
  - *Mejora recomendada:* Acompañar la respuesta paginada con metadatos `{ items, total, limite, offset }` (o `COUNT(*) OVER()` en el SP) para soportar correctamente paginación incluso si en el futuro se agregan filtros exclusivos de la tabla de registros (como búsqueda por ubicación, cuadrilla u oficio).

- [ ] **4. Compresión HTTP de respuestas (`UseResponseCompression`)**
  - *Dónde:* `backend/Program.cs`
  - *Beneficio:* Un JSON de previsualización con ~1,000 registros (~400 KB) se comprime a ~40–60 KB con Brotli/Gzip, haciendo la carga notablemente más rápida en conexiones lentas.

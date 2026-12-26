# Documento maestro de mejoras

> **Objetivo:** hoja de ruta única para convertir el MVP actual en un sistema
> totalmente robusto y desplegable en Digital Ocean (o proveedor similar).
> Fecha de elaboración: 6 de diciembre de 2026.
> Documentos relacionados: `IMPLEMENTACION.md` (estado funcional),
> `ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md`, `API.md`.

---

## 1. Diagnóstico actual

| Dimensión | Nivel | Nota |
| --- | --- | --- |
| Alcance funcional vs. documento maestro | ~80 % | Casi todos los módulos existen y funcionan |
| Robustez para producción | ~40 % | Sin CI, sin Docker, pruebas mínimas |
| Control de versiones | ❌ 0 % | **El repositorio no está inicializado en git** |
| Despliegue automatizado | ❌ 0 % | Sin CI/CD, sin Dockerfile, sin compose |

### Lo que ya está sólido (no rehacer)

- Monorepo de 4 piezas: API NestJS (24 módulos), Web Next.js, IA FastAPI, DB Drizzle/PostgreSQL (73 tablas, migración versionada).
- Seguridad base completa: JWT + refresh rotativo, MFA TOTP, RBAC por permisos, AES-256-GCM para credenciales, auditoría, throttler, helmet, DTOs validados.
- Multi-artista con aislamiento: sitio por slug/subdominio, middleware, verificación DNS TXT.
- Panel administrativo con 17 rutas consumiendo endpoints reales.
- Verificación manual: `npm run smoke` (8 flujos), `typecheck` y `build` sin errores.

### Brechas detectadas (evidencia)

| # | Brecha | Evidencia |
| --- | --- | --- |
| B1 | Sin git | `.git` no existe |
| B2 | Sin CI/CD | No hay `.github/workflows` |
| B3 | Sin contenedores | No existe ningún `Dockerfile` ni `docker-compose.yml` |
| B4 | API sin tests | `apps/api` tiene Jest configurado pero **cero** `*.spec.ts`; carpeta `test/` vacía |
| B5 | E2E mínimo | Solo `tests/e2e/public-site.spec.ts` (sitio público) |
| B6 | IA sin tests | `npm run test:ai` apunta a `apps/ai/tests`, que **no existe** |
| B7 | Pagos sin conectar | Sin `STRIPE_SECRET_KEY` el pago queda `pending` |
| B8 | OAuth social sin flujo | Credenciales cifradas y UI listas; falta autorización/publicación real |
| B9 | Firma electrónica sin proveedor | Solo evidencia interna, no firma cualificada |
| B10 | SMTP vacío | Correos registrados como "no enviados" |
| B11 | Tracking de analítica no implementado | `analytics.service.ts:200` (declarado explícitamente) |
| B12 | Colas sin usar | `bullmq` + `ioredis` en `dependencies`, ningún módulo los usa |
| B13 | Sin observabilidad | Solo `Logger` de NestJS; sin logs estructurados, métricas ni alertas |
| B14 | Imágenes sin procesar | `files.service.ts` guarda el buffer tal cual: sin resize, thumbnails ni WebP |
| B15 | Uploads validados por `mimetype` del cliente | `files.service.ts` no valida magic bytes (falsificable) |
| B16 | Inconsistencia de entorno | `.env.example` usa 4000/3000; `scripts/start.mjs` y la documentación usan **4001/3001** |
| B17 | Inconsistencia de marca | `.env.example` dice `APP_NAME=Hammock Productions`; el paquete es `hammock-productions` |
| B18 | Documentación delgada | `API.md` tiene 45 líneas; faltan manual de usuario y guía de despliegue |

---

## 2. Fase A — Cimientos (bloqueante; hacer antes que nada)

| Acción | Detalle | Cierra |
| --- | --- | --- |
| A1. Inicializar git | `.gitignore` con `.env`, `node_modules/`, `dist/`, `var/uploads/`, `test-results/` | B1 |
| A2. CI en GitHub Actions | En cada push/PR: `typecheck` + `build` + `test` + `audit` | B2, B4 parcial |
| A3. Dockerizar | `Dockerfile` API (multi-stage, Node 22), `Dockerfile` Web (output standalone), `Dockerfile` IA (Python 3.12 slim), `docker-compose.yml` con postgres, redis, caddy y paso de migración (`db:migrate && db:seed`) | B3 |
| A4. Unificar configuración | Alinear puertos (4001/3001) y `WEB_ORIGIN` en `.env.example`; corregir `APP_NAME`; eliminar `test:ai` roto o crear `apps/ai/tests` | B6, B16, B17 |
| A5. Backup inicial | Script de dump de Postgres a Spaces (S3) con cron | — |

**Criterio de salida:** `docker compose up` levanta el stack completo en una máquina limpia y `npm run smoke` pasa.

---

## 3. Fase B — Pruebas (separa "funciona" de "es robusto")

| Acción | Detalle | Cierra |
| --- | --- | --- |
| B1. Tests de integración API | `supertest`: auth (login/MFA/refresh/reset) y flujos core por módulo (artists, bookings, contracts, finance, commerce) | B4 |
| B2. Reglas de negocio críticas | Aislamiento por artista (lectura cruzada debe dar 403/404), validación de stock, totales por moneda, saldo de factura, estados de contrato | B4 |
| B3. E2E del panel | Playwright: login → crear artista → publicar sitio → pedido → contrato | B5 |
| B4. Tests de la IA | `apps/ai/tests` con pytest (health, capabilities, assist heurístico) | B6 |
| B5. Umbral de cobertura | Cobertura mínima en CI (empezar 40 % y subir) | B4 |

**Criterio de salida:** `npm run test` prueba de verdad; CI bloquea merges sin verde.

---

## 4. Fase C — Conectar la realidad (pendientes declarados)

| Acción | Detalle | Cierra |
| --- | --- | --- |
| C1. Pagos reales | Stripe (checkout + webhooks + reembolsos) o proveedor equivalente | B7 |
| C2. SMTP real | Transaccionales de verdad: reset de contraseña, notificaciones, confirmaciones | B10 |
| C3. OAuth social | Flujo de autorización aprobado por cada red + publicación programada | B8 |
| C4. Colas con BullMQ | Emails, PDFs, publicaciones programadas, reportes diferidos | B12 |
| C5. Tracking de analítica | Ingesta de visitas + agregados para `/admin` | B11 |
| C6. Firma electrónica | Integrar proveedor cualificado cuando haya contrato con el cliente | B9 |

**Nota:** C1–C3 y C6 dependen de credenciales/aprobación externa; no se simulan.

---

## 5. Fase D — Producción y despliegue en Digital Ocean

### 5.1 Modelo de alojamiento elegido

**Opción recomendada: Droplet + Docker Compose** (control total, menor costo).

```
Droplet Ubuntu (4 vCPU / 8 GB mín.)
└── docker compose
    ├── caddy        ← TLS y dominios (80/443 expuestos)
    ├── web          ← Next.js  (interno)
    ├── api          ← NestJS   (interno)
    ├── ai           ← FastAPI  (interno)
    ├── postgres     ← volumen con backup a Spaces
    └── redis        ← colas y caché
```

- Alternativa: **App Platform** si se quiere menos ops (~$50–70/mes con DB y Redis managed).
- Espacio de objetos: **DO Spaces** + CDN para archivos y backups (el SDK S3 ya está en `apps/api`).
- Dominios por artista: se mantiene la verificación DNS TXT existente.

**Regla de comunicación:** todos los servicios hablan por red interna de Docker
(`API_INTERNAL_URL`, `AI_SERVICE_URL`); solo Caddy queda expuesto. La API nunca
se expone al navegador (patrón ya implementado con el proxy `/api/public`).

### 5.2 Checklist de salida a producción

- [ ] TLS activo y redirección HTTPS
- [ ] `.env` por entorno con secretos generados (`npm run secrets`)
- [ ] Rate-limit específico en login/registro
- [ ] Backup automático de Postgres a Spaces + prueba de restauración
- [ ] Logs estructurados (pino) y errores a Sentry
- [x] `npm audit` + Dependabot en CI
- [ ] Índices revisados en las 73 tablas y paginación consistente
- [ ] Runbook: despliegue, rollback, restauración de BD
- [ ] `API.md` completo (o Swagger como fuente de verdad) + manual de usuario

---

## 6. Decisión de tecnología: Rust

### 6.1 Conclusión

**No migrar de lenguaje y no introducir Rust en esta etapa.** Digital Ocean
soporta el stack actual (Node 22, Python 3.12, PostgreSQL, Redis) sin fricción;
reescribir significaría perder el RBAC/MFA/auditoría ya probados y retrasar la
salida.

### 6.2 Candidatos Rust evaluados y su reemplazo en el stack actual

| Candidato Rust | Reemplazo elegido | Motivo |
| --- | --- | --- |
| Procesamiento de imágenes | **`sharp`** dentro de NestJS | Ya instalado (lo usa Next); es Rust con API de Node — sin segundo ecosistema |
| Generación de PDF | **Playwright HTML → PDF** | Ya instalado; maqueta mejor que `pdfkit` (hoy en `quote-pdf.ts` y `contract-pdf.ts`) |
| Ingesta de analítica alto throughput | **Node + BullMQ** | El tráfico real no lo exige; falta la cola, no el lenguaje |
| Búsqueda con relevancia | **PostgreSQL full-text** (`tsvector`, `pg_trgm`) | Ya hay Postgres; cubre artistas/oportunidades |
| Colas / tareas diferidas | **BullMQ + Redis** | Ya en `dependencies`, sin usar |
| Scripts / CLI | **Node (`scripts/*.mjs`)** | Patrón existente (`start.mjs`, `smoke.mjs`) |
| Entrega de imágenes | **Next `<Image>` + CDN Spaces** | Resolución en el borde |

### 6.3 Regla de reintroducción de Rust

Rust vuelve a la mesa **solo** si aparece un problema medido en producción:

1. Volumen real de imágenes (cientos de subidas/día) con latencia o CPU alta →
   worker de imágenes en Rust como **microservicio sidecar** (HTTP interno),
   nunca reescribiendo la API.
2. Servicio sostenido de ~10k+ req/s (p. ej. ingesta de analítica).
3. Procesamiento propio de audio/video.

Patrón de inserción permitido (de menor a mayor invasión): CLI en pipeline →
microservicio sidecar → módulo NAPI-rs / PyO3. **Nunca** reescritura de API ni web.

---

## 7. Plan de implementación por módulos nuevos

Los módulos previstos en la siguiente etapa se construyen **sobre este núcleo**
siguiendo el patrón existente (controller/service/DTO + `@RequirePermissions` +
migración Drizzle + ruta en `/admin/*`), respetando este orden:

1. **Primero Fase A y B** (git, CI, Docker, tests): cada módulo nuevo sin estos
   cimientos multiplica el costo de mantenerlo estable.
2. Luego Fase C según prioridad de negocio (pagos → SMTP → colas → analítica).
3. Los módulos nuevos entran con su test integrado desde el día uno.

---

## 8. Estimación

| Fase | Esfuerzo aproximado | Dependencias |
| --- | --- | --- |
| A — Cimientos | 1–2 días | Ninguna |
| B — Pruebas | 1–2 semanas | Fase A |
| C — Integraciones reales | 2–3 semanas | Credenciales externas (Stripe, SMTP, OAuth) |
| D — Producción DO | 1–2 semanas | Fases A–C |
| Módulos nuevos | Según alcance | Fases A–B primero |

---

## 9. Prioridades resumidas (top 10)

1. Inicializar git.
2. CI con typecheck + build + test.
3. Dockerizar los 4 servicios + compose.
4. Unificar puertos/marca del `.env.example`.
5. Tests de integración de la API (auth y flujos core).
6. E2E del panel con Playwright.
7. Stripe real o proveedor de pagos equivalente.
8. SMTP real → notificaciones que de verdad lleguen.
9. BullMQ para emails/PDFs/publicaciones.
10. Imágenes con `sharp` (thumbnails/WebP) + validación de magic bytes.

---

## Estado de cierre (25 dic 2026)

Revisión honesta de las brechas B1–B18 al 25 de diciembre de 2026. "Cerrada" significa
implementado y verificable en el repositorio; no implica que integraciones externas
estén operando sin credenciales.

| # | Brecha | Estado | Evidencia / motivo |
| --- | --- | --- | --- |
| B1 | Sin git | ❌ **No cerrada** | `.git` no existe; el repositorio no está inicializado ni tiene historial. |
| B2 | Sin CI/CD | ✅ Cerrada (en código) | `.github/workflows/ci.yml` con jobs `quality`, `ai-tests` y `e2e`. No se ha ejecutado en GitHub porque falta publicar el repo (B1). |
| B3 | Sin contenedores | ✅ Cerrada | `apps/api/Dockerfile`, `apps/web/Dockerfile` (standalone con static/public), `apps/ai/Dockerfile`, `docker-compose.yml` con `migrate` one-shot, dependencias sanas y healthchecks; `.dockerignore`. |
| B4 | API sin tests | ✅ Cerrada | Suite Jest en `apps/api/src/**/*.spec.ts` y `apps/api/test/*.spec.ts`; `npm test` ejecuta seguridad + API y `quality` las corre. |
| B5 | E2E mínimo | ✅ Cerrada | `tests/e2e/public-site.spec.ts`, `public-pages.spec.ts`, `podcasts.spec.ts` y `admin.spec.ts`; job `e2e` con Playwright Chromium. |
| B6 | IA sin tests | ✅ Cerrada | `apps/ai/tests/test_api.py` + `conftest.py` (28 pruebas): health, capabilities, 8 tareas, validaciones 422/413, sin acciones inventadas; `requirements-dev.txt`. |
| B7 | Pagos sin conectar | ✅ Cerrada en código (requiere credenciales) | Checkout Stripe (`checkoutUrl`) y webhook `POST /v1/public/payments/stripe/webhook` con verificación de firma e idempotencia. Sin `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` el pago sigue `pending` y no se simula. |
| B8 | OAuth social sin flujo | ❌ **No cerrada** | El flujo de autorización/publicación real en redes depende de aprobación y credenciales de cada proveedor; no se simula. |
| B9 | Firma electrónica sin proveedor | ❌ **No cerrada** | Solo existe firma/evidencia interna y revisión jurídica; no hay proveedor certificado contratado. |
| B10 | SMTP vacío | ❌ **No cerrada** | Sin `SMTP_*` configurado los correos se registran como no enviados; falta proveedor y dominio verificado para probar envíos reales. |
| B11 | Tracking de analítica no implementado | ✅ Cerrada | Tabla `analytics_events`, ingesta `POST /v1/public/track` (anónima, hash diario, ignora `/admin`) y consulta real en `/v1/analytics/overview` y `/v1/analytics/web-status`. |
| B12 | Colas sin usar | ✅ Cerrada | BullMQ + Redis para publicaciones/tareas diferidas con worker y fallback inline; visible en `/v1/health/ready` (`checks.jobs`). |
| B13 | Sin observabilidad | ⚠️ **Parcial (mejorada)** | Hay `/v1/health`, `/v1/health/ready` (DB, jobs, IA, storage, SMTP), auditoría y logs estructurados JSON por petición con `x-request-id` (`request-logger.middleware.ts`). Faltan recolector centralizado, métricas/alertas (Sentry) y backups monitorizados. |
| B14 | Imágenes sin procesar | ✅ Cerrada | `files.service.ts` procesa imágenes con `sharp` (orientación, redimensionado y variante WebP). |
| B15 | Uploads validados por `mimetype` del cliente | ✅ Cerrada | `file-validation.ts` valida magic bytes reales contra el MIME declarado antes de guardar. |
| B16 | Inconsistencia de entorno | ✅ Cerrada | `.env.example`, `scripts/start.mjs`, Docker y documentación alineados con API 4001, Web 3001, IA 8000 (standalone local en 3002). |
| B17 | Inconsistencia de marca | ✅ Cerrada (aclarada) | `APP_NAME=Hammock Productions` es el nombre comercial mostrado; `hammock-productions` es el nombre del paquete npm. No hay marca contradictoria. |
| B18 | Documentación delgada | ✅ Cerrada | README, QUICKSTART, API, ARCHITECTURE, SECURITY, TESTING, IMPLEMENTACION, MANUAL_USUARIO (por rol) y RUNBOOK (despliegue, respaldos, rollback, restauración e incidentes). |

### Pendientes que siguen abiertos tras el cierre

- **Git no inicializado** (B1) y, por tanto, CI sin ejecución remota real (B2);
  Dependabot y `npm audit` ya están en el repositorio.
- **OAuth social** (B8), **firma electrónica cualificada** (B9) y **SMTP real** (B10):
  dependen de terceros/credenciales y no se simulan.
- **Observabilidad y operación productiva** (B13): logs JSON por petición ya
  implementados; faltan métricas/alertas, backups automáticos verificados,
  TLS/Caddy y rate-limit distribuido. Usuario no root en contenedores aplicado
  y Dependabot + `npm audit` incorporados a CI.

### Correcciones aplicadas (26 dic 2026)

- `POST /v1/marketing/publications` devolvía 500: insertaba `platforms` (columna
  inexistente) y estado `draft` (fuera del enum). Ahora crea el borrador con
  `drafting`, persiste cada plataforma en `social_publication_targets` y las
  devuelve en el listado; aprobar/programar/entregar actualizan los targets.
- Flujo de recuperación de contraseña: nueva página `/recuperar-contrasena`,
  proxies `/api/auth/password/*` y enlace en el login (antes el enlace caía en 404).
- Panel: nueva pantalla `/admin/seguridad` para MFA TOTP y sesiones activas.
- Puertos por defecto de enlaces corregidos a 3001 (reset de contraseña y Stripe).
- Suscripción pública de fans con alcance por organización; transiciones de
  cotizaciones validadas antes de cambiar el estado de la contratación.
- Contenedores API/Web/IA con usuario no root; `.github/dependabot.yml` y
  `npm audit` en el job `quality`.
- **Contratos editables (26 dic 2026)**: 10 plantillas de sistema (5 Colombia, 5
  Estados Unidos) sembradas de forma idempotente, `POST /v1/contracts/preview`,
  editor en `/admin/contratos/nuevo` y `/admin/contratos/[id]` con casillas
  generales y económicas, cláusulas adicionales, texto editable, vista previa en
  vivo y PDF. Se acepta `renderedBody` en `POST /v1/contracts` (antes daba 400 y
  el contrato no se guardaba) y la vista previa ya no sobrescribe con vacíos las
  variables de contraparte, fechas y territorio.
- **Redes sociales**: lista central `apps/web/src/lib/platforms.ts` con 30
  plataformas + «otra», usada en marketing y en el formulario público de
  postulación; `PLATFORMS` de la API ampliado.
- **Constructor de sitios**: endpoints de páginas (`POST/PATCH/DELETE
  /v1/websites/:id/pages`), constructor visual en `/admin/sitios/[id]` (páginas,
  secciones tipadas, tema, SEO, plantillas, dominios, versiones, publicar) y ruta
  pública `/artistas/[slug]/[page]`.

### Verificación al cierre

- `npm run test:ai` → 28 passed.
- `npm test` → `@hammock/security` + `@hammock/api` en verde.
- `npm run smoke` → verde contra API 4001, Web 3001 e IA 8000.
- `docker compose config` y `yaml.safe_load` sobre `docker-compose.yml` y
  `.github/workflows/ci.yml` → válidos.

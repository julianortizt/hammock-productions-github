# Arquitectura

Monorepo con cuatro piezas principales: **API NestJS**, **Web Next.js**, **servicio
de IA FastAPI** y **paquetes compartidos** (`@hammock/db` con Drizzle/PostgreSQL y
`@hammock/security`). El proyecto externo `444 CAFÉ` (puerto 3000) no forma parte de
este repositorio y no se modifica.

## Servicios y puertos

| Servicio | Arranque | URL local |
| --- | --- | --- |
| Web | `scripts/start.mjs` → `next dev --webpack -p 3001` | http://localhost:3001 |
| API | `scripts/start.mjs` → `node apps/api/dist/main.js` | http://localhost:4001/v1 · Swagger `/docs` |
| IA | `scripts/start.mjs` → `uvicorn app.main:app` | http://localhost:8000/health |
| PostgreSQL | local / `docker compose` | localhost:5432 |
| Redis | local / `docker compose` | localhost:6379 |
| MinIO (compose) | `docker compose` | http://localhost:9000 (consola 9001) |

`scripts/start.mjs` (`npm start`) carga `.env` de la raíz, da prioridad a las
variables del proceso y fija los puertos estándar del stack (API 4001, web 3001, IA
8000). El arranque standalone de producción (`scripts/start-local.mjs`) sirve el
build `.next/standalone` en el puerto 3002 con la API en 4001.

## Estructura del repositorio

```text
apps/
  api/
    src/
      main.ts                 bootstrap, prefijo v1, Helmet, CORS, ValidationPipe, Swagger
      app.module.ts           módulos y guards/interceptores globales
      config/env.ts           validación de variables críticas al arrancar
      common/                 guards (Auth, Permissions), decoradores, auditoría, jobs BullMQ
      database/               servicio Drizzle
      auth/ users/ artists/ talent/ websites/ music/ bookings/ contracts/
      crm/ marketing/ finance/ market/ commerce/ podcasts/ notifications/
      analytics/ audit/ files/ integrations/ ai/ public/ health/
  web/
    src/app/                  App Router: corporativo, artistas/[slug], podcasts, admin/*
    src/app/api/              proxies same-origin (/api/public, /api/auth, /api/proxy)
    src/middleware.ts         espacio por artista y reescritura de subdominios
    next.config.ts            output standalone, headers de seguridad
  ai/
    app/main.py               FastAPI: /health, /v1/capabilities, /v1/assist
    app/config.py             Settings (pydantic-settings), secretos como SecretStr
    app/heuristics.py         heurísticas determinísticas de apoyo (sin métricas inventadas)
    tests/                    pytest (conftest aislado + test_api.py)
packages/
  db/                         esquema Drizzle, migraciones y seed
  security/                   password scrypt, tokens, AES-256-GCM, validación
scripts/                      start, start-local, smoke, gen-secrets, seed-podcasts
tests/e2e/                    Playwright (público, podcasts, admin)
```

## Flujos principales

### Navegador ↔ Web ↔ API

- Los componentes de servidor de Next.js consumen la API por red interna usando
  `API_INTERNAL_URL` (en Docker `http://api:4001`; en local `http://localhost:4001`).
- El navegador nunca llama directamente a la API: usa rutas same-origin
  `/api/public/*` (proxy público), `/api/auth/*` (login/logout con cookie) y
  `/api/proxy/*` (panel autenticado). Así se evita exponer la API interna y no se
  depende de CORS desde el browser.
- La API mantiene CORS restringido a `WEB_ORIGIN` para clientes directos.

### Multi-artista y sitios independientes

- Cada artista tiene un sitio publicado con páginas y secciones (`websites`).
- `apps/web/src/middleware.ts`:
  - Marca `x-hammock-artist-space: 1` para rutas `/artistas/<slug>/...`.
  - En un subdominio (`<slug>.localhost` en desarrollo o dominio verificado en
    producción) reescribe cualquier ruta bajo `/artistas/<slug>/...` (`/musica` →
    `/artistas/<slug>/musica`).
- Subpáginas del artista: home (hero + bio), `/musica` (lanzamientos), `/fechas`
  (eventos), `/tienda` (catálogo con carrito y checkout público), `/galeria` y
  `/contrataciones`.
- La resolución de dominio verificado se apoya en `GET /v1/public/site-domain` y en
  registros DNS TXT configurados desde el panel.

### Autenticación y autorización

- Login con email + contraseña + `orgSlug`; access token JWT de corta duración y
  refresh token rotativo almacenado en sesión.
- MFA TOTP opcional/obligatorio según configuración del usuario.
- Guards globales: `ThrottlerGuard` → `AuthGuard` → `PermissionsGuard`; los endpoints
  públicos se marcan con `@Public()`.
- `@RequirePermissions('recurso:accion')` controla cada endpoint; `AccessService`
  verifica pertenencia a la organización y aislamiento por artista.
- `AuditInterceptor` registra acciones sensibles en la tabla de auditoría.

### Datos

- PostgreSQL 16 con Drizzle ORM (`packages/db`), esquema versionado con migraciones
  (`drizzle-kit migrate`) y semilla (`tsx src/seed.ts`).
- Redis 7 se usa para la cola BullMQ (`BullMQ` + `ioredis`) de publicaciones y
  tareas diferidas; si `REDIS_URL` no está configurada o Redis no responde, la API
  usa un modo fallback inline registrado en `/v1/health/ready` (`checks.jobs`).
- Archivos: almacenamiento local (`STORAGE_LOCAL_DIR`) o S3/MinIO
  (`STORAGE_PROVIDER=s3`, `S3_*`). Se validan magic bytes y las imágenes se procesan
  con `sharp` (variantes WebP/miniaturas).
- Analítica: tablas propias de eventos/agregados alimentadas por
  `POST /v1/public/track` y consultadas por `/v1/analytics/*`; los indicadores se
  calculan sobre datos reales, sin métricas inventadas.

### Servicio de IA

- FastAPI independiente, sin estado. `app/config.py` valida la configuración con
  `pydantic-settings` y acepta alias (`AI_API_KEY`, `AI_MODEL`,
  `AI_TIMEOUT_SECONDS`) además de las variables canónicas `AI_PROVIDER_*`.
- `POST /v1/assist` admite 8 tareas. Sin proveedor configurado responde con
  plantillas determinísticas (`provider: hammock-heuristics`, `mode: heuristic`). Con
  `AI_PROVIDER_BASE_URL` + `AI_PROVIDER_API_KEY` + `AI_PROVIDER_MODEL` llama a un
  endpoint compatible con OpenAI Chat Completions y cae al modo heurístico si falla.
- La API NestJS lo consume por `AI_SERVICE_URL` (`/v1/ai/status` y
  `/v1/ai/assist`), añade contexto del artista autorizado y marca
  `humanApprovalRequired: true`.
- El servicio nunca ejecuta acciones externas ni inventa métricas.

### Pagos y comercio

- Catálogo por artista, productos con inventario y pedidos con validación de stock y
  totales por moneda.
- Pedido público (`POST /v1/public/sites/:artistSlug/orders`): si `STRIPE_SECRET_KEY`
  está configurada se crea una sesión de Stripe Checkout y se devuelve `checkoutUrl`;
  si no, el pago queda `pending` (no se simula).
- `POST /v1/public/payments/stripe/webhook` recibe eventos de Stripe con verificación
  de firma (`STRIPE_WEBHOOK_SECRET`) y actualiza pago/pedido de forma idempotente.

### Web: rutas principales

- Corporativo: `/`, `/nosotros`, `/servicios`, `/artistas`, `/talento`,
  `/contrataciones`, `/contacto`, `/podcasts`, `/carrito`, `/gracias`.
- Panel `/admin/*`: resumen, artistas, sitios, usuarios, talento, contrataciones,
  contratos, CRM, marketing, mercado, música, podcast, comercio, finanzas,
  integraciones, IA, auditoría y portal de artista.
- `next.config.ts` define `output: standalone`, cabeceras `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` y `poweredByHeader:
  false`.

## Contenedores y despliegue

- `apps/api/Dockerfile`: Node 22 alpine, `npm ci`, build de db/security/api, CMD
  `node apps/api/dist/main.js`.
- `apps/web/Dockerfile`: Node 22 alpine, build de db/security/web, copia
  `.next/static` y `public` al directorio standalone y ejecuta
  `.next/standalone/apps/web/server.js` en el puerto 3001.
- `apps/ai/Dockerfile`: Python 3.12 slim, `requirements.txt`, uvicorn en 8000.
- `docker-compose.yml`: `postgres` (16-alpine), `redis` (7-alpine), `minio`,
  `migrate` (one-shot: `db:migrate && db:seed`, depende de postgres sano), `api`
  (depende de postgres/redis sanos y de `migrate` completado con éxito), `web`
  (depende de api sano) y `ai`. Healthchecks en postgres, redis, api, web y ai.
- `.dockerignore` excluye `node_modules`, artefactos, `.env*` y datos locales del
  contexto de build.
- Despliegue recomendado (ver `docs/MEJORAS.md`): Droplet + Docker Compose con Caddy
  como único servicio expuesto (80/443) y el resto en red interna.

## Referencias

- [`docs/IMPLEMENTACION.md`](IMPLEMENTACION.md) — estado funcional y pendientes.
- [`docs/API.md`](API.md) — catálogo de endpoints.
- [`docs/SECURITY.md`](SECURITY.md) — controles de seguridad.
- [`docs/TESTING.md`](TESTING.md) — pruebas y CI.

# Hammock Productions

Plataforma integral de representación, promoción y desarrollo de talentos musicales:
gestión de artistas, sitios independientes por artista, contrataciones, contratos,
CRM, finanzas, derechos, comercio, marketing, podcasts, analítica y un asistente de
IA con revisión humana obligatoria.

> Estado de corte: **25 de diciembre de 2026**. Este README describe el estado real
> del repositorio; los pendientes se detallan en [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

## Estado actual

- **API** (`apps/api`, NestJS 12): 24 módulos REST bajo `/v1`, Swagger en `/docs`,
  autenticación JWT con refresh rotativo, MFA TOTP, RBAC por permisos, auditoría,
  multi-organización y aislamiento por artista.
- **Web** (`apps/web`, Next.js 16 con App Router): sitio corporativo, espacio propio
  por artista (`/artistas/[slug]` y subdominios `<slug>.localhost`), catálogo público
  `/podcasts`, carrito/tienda y panel administrativo en `/admin/*`.
- **IA** (`apps/ai`, FastAPI): `/health`, `/v1/capabilities` y `/v1/assist` para 8
  tareas. Funciona en modo heurístico determinístico sin proveedor externo y puede
  usar un proveedor compatible con OpenAI si se configuran sus credenciales. Nunca
  ejecuta acciones: todo resultado es un borrador con revisión humana.
- **Datos** (`packages/db`, Drizzle ORM + PostgreSQL): esquema versionado, migraciones
  y semilla demo idempotente.
- **Seguridad** (`packages/security`): hash scrypt, tokens, cifrado AES-256-GCM,
  validación de magic bytes de archivos y procesamiento de imágenes con `sharp`.
- **Calidad**: tests Jest de seguridad y API, tests pytest de IA, smoke en vivo,
  suite Playwright y CI en GitHub Actions (`quality`, `ai-tests`, `e2e`).

Pendientes reales (no simulados): OAuth social y publicación automática en redes
(dependen de aprobación de cada proveedor), firma electrónica cualificada (requiere
proveedor certificado), SMTP transaccional real (sin `SMTP_*` los correos quedan
registrados como no enviados), operación productiva (TLS, backups verificados,
recolector de logs/métricas y rate-limit distribuido) y el repositorio aún no está
inicializado en git. La API emite logs JSON por petición con `x-request-id` y el
panel incluye `/admin/seguridad` (MFA y sesiones) y `/recuperar-contrasena`.

## Puertos y URLs

| Servicio | URL local | Notas |
| --- | --- | --- |
| Web | http://localhost:3001 | Panel en `/admin/login`, podcasts en `/podcasts` |
| API | http://localhost:4001/v1 | Swagger: http://localhost:4001/docs |
| IA | http://localhost:8000 | `GET /health`, `GET /v1/capabilities`, `POST /v1/assist` |
| PostgreSQL | localhost:5432 | Base `manager`, usuario `manager` (por defecto) |
| Redis | localhost:6379 | Colas BullMQ y trabajos diferidos |
| MinIO (opcional, compose) | http://localhost:9000 | Consola en http://localhost:9001 |

El puerto 3000 está reservado para el proyecto externo `444 CAFÉ` y no se usa aquí.

## Requisitos

- Node.js >= 20.19 (recomendado 22+; probado con Node 24) y npm >= 9.2
- Python 3.12+ (probado con 3.14) para el servicio de IA (`requirements.txt`; usa `python3` o `python`)
- PostgreSQL 16 y Redis 7 (locales o vía Docker)
- Docker + Docker Compose (opcional, para el stack contenerizado)

## Arranque local

```powershell
# 1. Dependencias Node y Python
npm install
python3 -m venv apps/ai/.venv
apps/ai/.venv/bin/python -m pip install -r apps/ai/requirements.txt
# (Windows PowerShell: py -m venv apps/ai/.venv; apps/ai/.venv\Scripts\python -m pip install -r apps/ai/requirements.txt)

# 2. Configuración (local)
Copy-Item .env.example .env
# Opcional pero recomendado: npm run secrets  (pega los valores en .env)

# 3. Base de datos
npm run db:migrate
npm run db:seed

# 4. Stack completo: API 4001 + Web 3001 + IA 8000
npm start
```

`npm start` (`scripts/start.mjs`) carga el `.env` de la raíz, fija los puertos
estándar (4001/3001/8000) y arranca:

- API: `node apps/api/dist/main.js` (requiere `npm run build` previo si se cambió el código)
- Web: `next dev --webpack -p 3001` (se usa webpack para evitar el crash de Turbopack)
- IA: `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir apps/ai`

Alternativa con build de producción standalone en el puerto 3002:
`npm run build` y luego `npm run start:local` (API 4001 + Web standalone 3002).

### Docker Compose

```powershell
docker compose up --build
```

Servicios: `postgres`, `redis`, `minio`, `migrate` (one-shot: migraciones + semilla,
debe terminar con éxito), `api`, `web` y `ai`. La API espera a que `migrate` termine
correctamente y a que PostgreSQL/Redis estén sanos. El `.env` de la raíz es requerido
por `env_file` (copiar desde `.env.example`).

## Credenciales de desarrollo

Semilla por defecto (cambiar antes de producción):

- Panel: http://localhost:3001/admin/login
- Organización (`orgSlug`): `cumbre`
- Usuario: `admin@hammock.local`
- Contraseña: `CambieEstaClave1!`

Generar secretos nuevos con `npm run secrets` y actualizar
`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `APP_ENCRYPTION_KEY` y `AI_SERVICE_TOKEN`.

## Estructura del repositorio

```
apps/
  api/            API NestJS (24 módulos, Swagger en /docs, Dockerfile)
  web/            Next.js 16 App Router (sitio corporativo, artistas, admin, Dockerfile)
  ai/             Servicio FastAPI (app/, tests/, requirements*.txt, Dockerfile)
packages/
  db/             Esquema Drizzle, migraciones y semilla
  security/       Contraseñas, JWT/tokens, AES-256-GCM, validación de archivos
scripts/
  start.mjs       Arranque unificado API + Web + IA (4001/3001/8000)
  start-local.mjs Arranque con build standalone (API 4001 + Web 3002)
  smoke.mjs       Verificación en vivo del stack
  gen-secrets.mjs Generador de secretos
  seed-podcasts.mjs Semilla auxiliar de podcasts
docs/             API, arquitectura, seguridad, pruebas, implementación y mejoras
tests/e2e/        Pruebas Playwright (sitio público y flujo admin)
.github/workflows/ci.yml  Integración continua
docker-compose.yml, .dockerignore
```

## Pruebas y verificación

| Comando | Qué ejecuta |
| --- | --- |
| `npm test` | Tests de `@hammock/security` + `@hammock/api` (Jest) |
| `npm run test:security` | Solo pruebas de seguridad y cifrado |
| `npm run test:api` | Solo pruebas de la API |
| `npm run test:ai` | pytest sobre `apps/ai/tests` (28 pruebas) |
| `npm run test:e2e` | Playwright (`tests/e2e`, requiere stack levantado) |
| `npm run smoke` | Comprobación en vivo: API, DB ready, sitio público, podcasts, login, web y IA (IA tolerada si no está) |
| `npm run typecheck` | TypeScript de db, api y web |
| `npm run build` | Build de security, db, api y web |

Para los tests de IA en desarrollo: `pip install -r apps/ai/requirements.txt -r apps/ai/requirements-dev.txt`.

Detalles de cobertura y CI en [`docs/TESTING.md`](docs/TESTING.md).

## Variables de entorno principales

Todas las variables están documentadas en `.env.example`. Las más relevantes:

| Variable | Uso |
| --- | --- |
| `DATABASE_URL`, `POSTGRES_*` | Conexión PostgreSQL (API, Drizzle, compose) |
| `REDIS_URL` | Colas BullMQ; sin ella la API usa fallback inline |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `APP_ENCRYPTION_KEY` | Secretos obligatorios (JWT >= 32 caracteres; clave AES de 32 bytes en base64) |
| `WEB_ORIGIN`, `API_PORT`, `API_PUBLIC_URL`, `API_INTERNAL_URL` | Puertos y CORS del stack (4001/3001) |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CORPORATE_URL` | URLs públicas de la web |
| `AI_SERVICE_URL`, `AI_SERVICE_TOKEN` | Comunicación API → servicio IA |
| `AI_PROVIDER_BASE_URL`, `AI_PROVIDER_API_KEY`, `AI_PROVIDER_MODEL` | Proveedor LLM opcional compatible con OpenAI (alias `AI_API_KEY`, `AI_MODEL`) |
| `STORAGE_PROVIDER`, `STORAGE_LOCAL_DIR`, `S3_*` | Almacenamiento local o S3/MinIO |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Correo transaccional (vacío = no se envían) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Checkout y webhook de Stripe (opcional) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_DEMO`, `DEFAULT_ORG_SLUG` | Datos de la semilla |

## Documentación

- [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md) — estado real por módulo y pendientes
- [`QUICKSTART.md`](QUICKSTART.md) — guía de arranque en pocos pasos
- [`docs/API.md`](docs/API.md) — catálogo de endpoints por módulo
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arquitectura y flujos
- [`docs/SECURITY.md`](docs/SECURITY.md) — controles de seguridad
- [`docs/TESTING.md`](docs/TESTING.md) — estrategia de pruebas y CI
- [`docs/MEJORAS.md`](docs/MEJORAS.md) — hoja de ruta y estado de cierre B1–B18
- [`docs/MANUAL_USUARIO.md`](docs/MANUAL_USUARIO.md) — manual funcional por rol
- [`docs/RUNBOOK.md`](docs/RUNBOOK.md) — despliegue, respaldos, rollback e incidentes

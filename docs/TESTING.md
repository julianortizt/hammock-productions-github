# Pruebas y verificación

El repositorio combina pruebas automáticas (Jest, pytest, Playwright), una
verificación en vivo (`npm run smoke`) y un pipeline de CI en GitHub Actions.

## Resumen de comandos

| Comando | Alcance | Requisitos |
| --- | --- | --- |
| `npm test` | `@hammock/security` + `@hammock/api` (Jest) | `npm ci` |
| `npm run test:security` | Solo seguridad (`packages/security/src/security.spec.ts`) | Node |
| `npm run test:api` | Solo API (Jest, `apps/api/src` y `apps/api/test`) | Node; tests de integración requieren PostgreSQL/Redis si aplican |
| `npm run test:ai` | pytest de `apps/ai/tests` | `requirements.txt` + `requirements-dev.txt` |
| `npm run test:e2e` | Playwright (`tests/e2e`) | Stack arriba en 3001/4001/8000 |
| `npm run smoke` | Verificación en vivo del stack | Stack arriba (la IA es opcional) |
| `npm run typecheck` | `tsc --noEmit` en db, api y web | `npm ci` |
| `npm run build` | Build de security, db, api y web | `npm ci` |

## Tests de API (Jest)

- Configuración: `apps/api/package.json` (`jest --runInBand --passWithNoTests`,
  `ts-jest`, `roots: src` y `test`, `testMatch: **/*.spec.ts`).
- Los specs viven junto al código (`apps/api/src/**/*.spec.ts`) o en
  `apps/api/test/*.spec.ts`. Al cierre existen:
  - `test/env.spec.ts`: validación de variables críticas al arranque.
  - `test/file-validation.spec.ts`: magic bytes y tipos permitidos.
  - `test/stripe-webhook.spec.ts`: firma HMAC de Stripe, tolerancia y extracción
    del pedido pagado.
  - `test/api.integration.spec.ts`: integración HTTP con `supertest` sobre
    `AppModule` (login, pedidos, stock, webhook); se omite automáticamente si no
    hay PostgreSQL disponible (`describe.skip`).
- Se ejecutan con `npm run test:api` o como parte de `npm test`.

## Tests de seguridad (`@hammock/security`)

`packages/security/src/security.spec.ts` (Jest) verifica:

- Hash scrypt y verificación de contraseñas (rechazo de contraseñas cortas y hashes
  malformados).
- Cifrado AES-256-GCM (`encryptSecret`/`decryptSecret`): ida y vuelta, detección de
  manipulación de ciphertext/authTag/IV y rechazo de claves de tamaño inválido.
- Tokens aleatorios URL-safe, SHA-256 determinista y `slugify`.

Se ejecuta con `npm run test:security`.

## Tests de IA (pytest)

Ubicación: `apps/ai/tests/`.

- `conftest.py` aísla la configuración: limpia las variables de proveedor
  (`AI_PROVIDER_*`, `AI_API_KEY`, `AI_MODEL`) antes de importar la app, de modo que
  las pruebas siempre corren en modo heurístico aunque el `.env` local tenga un
  proveedor. Expone un `TestClient` de FastAPI.
- `test_api.py` (28 pruebas) cubre:
  - `GET /health` → `200`, `status: ok`, `mode: heuristic`,
    `providerConfigured: false`, `humanReviewRequired: true`.
  - `GET /v1/capabilities` → las 8 tareas del contrato, `decisionSupport`,
    `humanReviewRequired` y limitaciones (no ejecuta acciones contractuales).
  - `POST /v1/assist` para cada una de las 8 tareas: `200`, `mode: heuristic`,
    `content` no vacío, `provider: hammock-heuristics`, `model: deterministic-v1`,
    advertencias de verificación y contexto territorial.
  - Que el resultado es solo texto + advertencias, sin campos ni marcas de acciones
    ejecutadas; avisos legales en `contract_summary` y decisión humana en
    `talent_summary`.
  - Validación: `input` demasiado corto (`422`), tarea inválida (`422`), campos
    ausentes (`422`), `input` > 8000 (`422` por esquema) y `input` mayor al límite
    operativo reducido (`413`).

Dependencias de desarrollo: `apps/ai/requirements-dev.txt` (`pytest`, `httpx`).

```powershell
python -m pip install -r apps/ai/requirements.txt -r apps/ai/requirements-dev.txt
npm run test:ai
```

## Smoke en vivo

`scripts/smoke.mjs` (`npm run smoke`) valida contra los servicios levantados:

1. `GET /v1/health` → `ok`; `GET /v1/health/ready` → `checks.database === "ok"`.
2. `GET /v1/public/sites/valentina-rios` devuelve el artista y su catálogo activo.
3. `GET /v1/public/podcasts` es un arreglo (si la API viva aún no tiene desplegado el
   endpoint responde `404` y se emite una advertencia, sin tumbar el smoke).
4. Login admin (`admin@hammock.local` / semilla) devuelve `accessToken` y
   `GET /v1/websites` responde con datos.
5. Web: `GET /`, `GET /podcasts` y `GET /artistas/valentina-rios` responden `200`.
6. IA (opcional): `/health` y `/v1/capabilities` con 8 tareas; si la IA no está
   arriba se emite `warn` y el smoke continúa.

Variables opcionales: `SMOKE_API_URL`, `SMOKE_WEB_URL`, `SMOKE_AI_URL`,
`SMOKE_ADMIN_EMAIL`, `SMOKE_ADMIN_PASSWORD`, `SMOKE_ORG_SLUG`.

## E2E con Playwright

Configuración: `playwright.config.ts` (`testDir: ./tests/e2e`, `baseURL:
http://localhost:3001`, `reuseExistingServer: true`; si no hay servidor arranca
`node scripts/start.mjs`). Chromium headless. Requiere base de datos migrada y
sembrada y el stack en 3001/4001/8000.

```powershell
npx playwright install chromium   # primera vez
npm run test:e2e                  # o: npx playwright test
```

Suites en `tests/e2e/`:

- `public-site.spec.ts`: cabecera corporativa, home del espacio del artista,
  subpáginas `/musica`, `/tienda`, `/contrataciones` y subdominio
  `valentina-rios.localhost:3001/musica`.
- `public-pages.spec.ts`: páginas públicas corporativas con cabecera/pie, `/gracias`
  y `/carrito` en estados de resultado.
- `podcasts.spec.ts`: página `/podcasts` sin errores de página ni títulos ficticios
  antiguos, y proxy `/api/v1/podcasts`.
- `admin.spec.ts`: login real con credenciales de semilla y recorrido de las
  secciones principales del panel `/admin` sin errores 500 ni `pageerror`.

## Integración continua (`.github/workflows/ci.yml`)

Se ejecuta en push, pull request y `workflow_dispatch`.

| Job | Servicios | Pasos principales |
| --- | --- | --- |
| `quality` | `postgres:16` y `redis:7` con healthchecks | `npm ci`, `cp .env.example .env`, `db:migrate`, `db:seed`, `typecheck`, `build`, `test:security`, `test:api` y comprobación de sintaxis Python de la IA |
| `ai-tests` | — | Python 3.12, `pip install -r apps/ai/requirements.txt -r apps/ai/requirements-dev.txt`, `pytest apps/ai/tests -q` |
| `e2e` (`continue-on-error: true`) | `postgres:16` y `redis:7` | Playwright Chromium, migración + semilla, build, arranque de `scripts/start.mjs`, `npx playwright test` y artefactos de diagnóstico (`stack.log`, `test-results`) |

Las variables del job equivalen a `.env.example` adaptadas a `localhost`
(`DATABASE_URL`, `REDIS_URL`, secretos JWT >= 32 caracteres, `APP_ENCRYPTION_KEY`
base64 de 32 bytes, URLs públicas 4001/3001 y `AI_SERVICE_URL`).

## Base de datos para pruebas locales

```powershell
npm run db:migrate
npm run db:seed
```

La semilla es idempotente y crea la organización `cumbre`, el usuario admin demo,
artistas (incluido `valentina-rios`), sitio, productos, podcasts y datos de ejemplo.

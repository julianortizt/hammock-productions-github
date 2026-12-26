# Estado local y adelantos (Hammock Productions)

Fecha: 2026-12-25 (verificación local en esta máquina)

## Qué es el sistema
Monorepo de la plataforma Hammock Productions (gestión/representación de talentos musicales):
- `apps/api` (NestJS 12, REST `/v1`): 24 módulos (auth JWT+refresh, MFA TOTP, RBAC, multi-org, artistas, talento, sitios, música/derechos, bookings, contratos, CRM, marketing, analítica, finanzas, mercado, integraciones, IA, notificaciones, público, podcasts, comercio, health). Swagger en `/docs`. BullMQ+Redis (fallback inline). Uploads con validación magic-bytes + `sharp`. Stripe checkout/webhook firmado.
- `apps/web` (Next.js 16 App Router, React 19): sitio corporativo, sitio por artista (`/artistas/[slug]` + subdominio/dominio vía `src/proxy.ts`), podcasts, carrito/tienda, panel `/admin/*`.
- `apps/ai` (FastAPI): `/health`, `/v1/capabilities`, `/v1/assist` (8 tareas). Modo heurístico determinístico; proveedor OpenAI-compatible opcional. Borradores con revisión humana (no ejecuta acciones).
- `packages/db` (Drizzle + PostgreSQL, migraciones/seed) y `packages/security` (scrypt, tokens, AES-256-GCM, validación de archivos).
- Infra: `docker-compose.yml` (postgres/redis/minio/migrate/api/web/ai), Dockerfiles, scripts, Jest/pytest/Playwright, CI.

## Estado actual (verificado)
Sistema corriendo en local:
- Web: http://localhost:3001 (admin: http://localhost:3001/admin/login)
- API: http://localhost:4001/v1 (health: `/v1/health`, ready: `/v1/health/ready`, Swagger: http://localhost:4001/docs)
- IA: http://localhost:8000/health

Comprobación: `/v1/health/ready` => `ready` (database ok, redis/jobs ok), `/v1/public/podcasts` responde, home web carga.

Credenciales demo (solo desarrollo, seed): org `cumbre`, usuario `admin@hammock.local`, contraseña `CambieEstaClave1!`.

Log del arranque actual: `/tmp/hammock-start.log`.

## Adelantos / mejoras aplicadas
- Se eliminó BOM UTF-8 de Dockerfiles/config afectados (`apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/ai/Dockerfile`, `apps/ai/app/config.py`, `.env.example`, `.env`).
- Python portable + venv IA: `scripts/run-python.mjs` (usa `PYTHON_BIN` o `apps/ai/.venv` o `python3/python`); `scripts/start.mjs` resuelve Python igual y avisa si falta `.env`; `dev:ai`/`test:ai` usan el wrapper. `.gitignore` ignora `.venv`.
- Arranque local: `start.mjs`/`start-local.mjs` cargan `.env` con aviso; CORS por defecto corregido a `http://localhost:3001` (`apps/api/src/main.ts`).
- Web más robusta: timeout 3s en lookup de dominio (`apps/web/src/proxy.ts`) y 8s en fetch server-side (`apps/web/src/lib/api.ts`); build web en `--webpack` (`apps/web/package.json`) por compatibilidad.
- DB/colas: `packages/db/src/index.ts` expone `$client`; `DatabaseService` cierra pool en shutdown; `database.module` evita pool doble (inyección correcta de `DB`); `JobsService` cierra worker/queue/redis en `onModuleDestroy`.
- Docker/entorno: MinIO fijado a `RELEASE.2024-12-18T13-15-44Z` (sin `latest`); `.dockerignore` ampliado (`.venv`, `*.out`, `*.err`).
- Higiene: `.gitignore` ampliado para logs/out; se limpiaron logs/out basura de la raíz.
- Docs/config local: `README.md` y `QUICKSTART.md` actualizados (node recomendado 22+, python3/venv, flujo local). `.env.example` usable para desarrollo local (secretos marcados solo-dev; rotar con `npm run secrets`). `engines` relajados a `node >=20.19`/`npm >=9.2`.
- Dependencia nativa local: instalado `lightningcss-linux-x64-gnu` para compilar en Linux x64.

## Cómo levantar en local
```bash
# 1) Dependencias
npm install
python3 -m venv apps/ai/.venv
apps/ai/.venv/bin/python -m pip install -r apps/ai/requirements.txt

# 2) Config (local)
cp .env.example .env
# (opcional recomendado) npm run secrets  -> pegar en .env

# 3) DB (Postgres/Redis activos en 5432/6379)
npm run db:migrate
npm run db:seed

# 4) Build API (si cambias código) y levantar stack
npm run build -w @hammock/api
npm start
```
Smoke: `npm run smoke`.

Detener procesos del stack: `kill $(ss -ltnp | grep -E ':4001|:3001|:8000' | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | sort -u)`

## Notas de esta máquina
- El `.env` apuntaba a Postgres en `localhost:5432`, pero ese Postgres no tenía el rol/base `manager` (existía otro Postgres en `5433`). Se creó el rol/base en `5432` y se ejecutaron migraciones+seed ahí, para que `npm start` funcione con la config por defecto.
- El directorio no es un repo git (`.git` no existe); no se inicializó.
- Docker no está instalado en este entorno.

## Pendientes reales (no cerrados)
- OAuth social/publicación real en redes (depende de aprobación/credenciales de proveedores).
- Firma electrónica cualificada (requiere proveedor certificado).
- SMTP transaccional real (sin `SMTP_*` los correos se registran como no enviados).
- Despliegue productivo/hardening: TLS/Caddy, backups+restore probados, observabilidad/Sentry, rate-limit compartido en Redis (runbook en `docs/RUNBOOK.md`; usuario no root, Dependabot y `npm audit` ya aplicados).
- CI remota (workflow listo, falta repo git/GitHub).

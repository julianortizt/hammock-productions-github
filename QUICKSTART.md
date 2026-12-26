# Inicio rápido — Hammock Productions

Guía mínima para levantar el stack local (API 4001, Web 3001, IA 8000) y
verificarlo. Estado y pendientes en [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

## 1. Requisitos

- Node.js >= 20.19 y npm >= 9.2 (recomendado Node 22+)
- Python 3.12+ con `pip` (el comando puede ser `python3` o `python`)
- PostgreSQL 16 en `localhost:5432` y Redis 7 en `localhost:6379`
  (o `docker compose up -d postgres redis`)
- Opcional: Docker para levantar todo con `docker compose up --build`

## 2. Preparar

> Nota: `.env.example` incluye valores **solo para desarrollo local** (no producción). Para un entorno compartido/real, ejecuta `npm run secrets` y reemplaza JWT/`APP_ENCRYPTION_KEY`/`AI_SERVICE_TOKEN`.


```powershell
npm install
python3 -m venv apps/ai/.venv
apps/ai/.venv/bin/python -m pip install -r apps/ai/requirements.txt  # Linux/macOS
# Windows: py -m venv apps/ai/.venv; apps/ai/.venv/Scripts/python -m pip install -r apps/ai/requirements.txt

# Copiar configuración local (contiene secretos solo para desarrollo)
Copy-Item .env.example .env

# Crear esquema y datos demo
npm run db:migrate
npm run db:seed
```

## 3. Arrancar

```powershell
npm run build      # necesario para apps/api/dist/main.js (si cambias código)
npm start          # API 4001 + Web 3001 (--webpack) + IA 8000
```

## 4. Comprobar

```powershell
npm run smoke      # API, DB ready, sitio público, podcasts, login, web, IA
```

## 5. Accesos

| Recurso | URL |
| --- | --- |
| Web | http://localhost:3001 |
| Panel admin | http://localhost:3001/admin/login |
| Podcasts | http://localhost:3001/podcasts |
| Swagger | http://localhost:4001/docs |
| API health | http://localhost:4001/v1/health |
| API readiness | http://localhost:4001/v1/health/ready |
| IA health | http://localhost:8000/health |
| IA Swagger/OpenAPI | http://localhost:8000/docs |

Credenciales de la semilla demo: organización `cumbre`,
`admin@hammock.local` / `CambieEstaClave1!`. Cámbielas antes de exponer el sistema.

## 6. Pruebas

```powershell
npm test               # seguridad + API (Jest)
npm run test:ai        # IA (pytest, requiere requirements-dev.txt)
npm run test:e2e       # Playwright (requiere stack arriba)
```

Para instalar dependencias de test de IA:
`python3 -m venv apps/ai/.venv
apps/ai/.venv/bin/python -m pip install -r apps/ai/requirements.txt  # Linux/macOS
# Windows: py -m venv apps/ai/.venv; apps/ai/.venv/Scripts/python -m pip install -r apps/ai/requirements.txt -r apps/ai/requirements-dev.txt`.

## 7. Levantar todo con Docker

```powershell
docker compose up --build
```

El servicio one-shot `migrate` ejecuta migraciones y semilla antes de arrancar `api`;
`web` y `ai` esperan a que la API esté sana.

# Accesos y arranque local

> Actualizado al 25 de diciembre de 2026. La guía principal está en
> [`README.md`](../README.md) y [`QUICKSTART.md`](../QUICKSTART.md); el estado real
> en [`docs/IMPLEMENTACION.md`](IMPLEMENTACION.md).

## Arranque recomendado

```powershell
npm install
python -m pip install -r apps/ai/requirements.txt
Copy-Item .env.example .env
npm run db:migrate
npm run db:seed
npm run build
npm start          # API 4001 + Web 3001 + IA 8000
```

## Accesos

| Recurso | URL |
| --- | --- |
| Web | http://localhost:3001 |
| Panel admin | http://localhost:3001/admin/login |
| Portal de artista | http://localhost:3001/admin/portal |
| Podcasts | http://localhost:3001/podcasts |
| API | http://localhost:4001/v1 |
| Swagger | http://localhost:4001/docs |
| Health API | http://localhost:4001/v1/health |
| Readiness API | http://localhost:4001/v1/health/ready |
| IA | http://localhost:8000/health |
| PostgreSQL | localhost:5432 (base `manager`) |
| Redis | localhost:6379 |

Credenciales de semilla (solo desarrollo): organización `cumbre`,
`admin@hammock.local` / `CambieEstaClave1!`. Cámbielas antes de exponer el sistema.

## Arranque alternativo (build standalone)

`npm run start:local` (o `start-local.cmd`) levanta la API en 127.0.0.1:4001 y el
build standalone de la web en 127.0.0.1:3002. Requiere `npm run build` previo.

## Notas

- Sin PostgreSQL migrado/sembrado el login real y los datos dinámicos no funcionan.
- Sin Redis la API usa el fallback inline de trabajos (visible en
  `/v1/health/ready`).
- `npm run smoke` valida el stack en vivo; la IA es opcional y se tolera si no está.
- En Docker: `docker compose up --build`; el servicio `migrate` ejecuta migraciones
  y semilla antes de arrancar la API.

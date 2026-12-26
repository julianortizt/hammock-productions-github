# Resumen del sistema — Hammock Productions

> Resumen antiguo reemplazado. El estado real está en
> [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

| Servicio | URL local | Estado |
| --- | --- | --- |
| Web (Next.js 16) | http://localhost:3001 | Operativo (`npm start`) |
| Panel admin | http://localhost:3001/admin/login | Operativo (credenciales de semilla) |
| Podcasts | http://localhost:3001/podcasts | Operativo (catálogo público) |
| API NestJS | http://localhost:4001/v1 · Swagger `/docs` | Operativo |
| Servicio IA FastAPI | http://localhost:8000/health | Operativo (modo heurístico por defecto) |
| PostgreSQL 16 | localhost:5432 | Requerido para datos reales |
| Redis 7 | localhost:6379 | Colas BullMQ (fallback inline si falta) |

Arranque y pruebas: ver [`README.md`](README.md), [`QUICKSTART.md`](QUICKSTART.md) y
[`docs/TESTING.md`](docs/TESTING.md).

Pendientes que no deben darse por terminados: git sin inicializar, OAuth social,
firma electrónica cualificada, SMTP transaccional real y despliegue productivo
(TLS, backups, observabilidad). Detalle en [`docs/MEJORAS.md`](docs/MEJORAS.md)
(sección "Estado de cierre (25 dic 2026)").

# Vista final — Hammock Productions

> Documento antiguo reemplazado. Consulte
> [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md) para el estado real y
> [`docs/MEJORAS.md`](docs/MEJORAS.md) (sección "Estado de cierre (25 dic 2026)")
> para las brechas abiertas y cerradas.

Resumen al 25 de diciembre de 2026:

- **Operativo en local:** Web http://localhost:3001, API
  http://localhost:4001/v1 (Swagger `/docs`), IA http://localhost:8000/health,
  PostgreSQL 5432 y Redis 6379.
- **Arranque:** `npm start` (API + Web con `next dev --webpack -p 3001` + IA) o
  `docker compose up --build`.
- **Verificación:** `npm run smoke`, `npm test`, `npm run test:ai`,
  `npm run test:e2e`.
- **Nuevo en el cierre:** Stripe Checkout + webhook firmado, analítica web propia
  (`POST /v1/public/track`), catálogo público `GET /v1/public/podcasts`, imágenes
  con `sharp`, validación de magic bytes, CI y tests de IA, Docker con `migrate`.
- **Pendiente y no simulado:** git sin inicializar, OAuth social, firma electrónica
  cualificada, SMTP real y despliegue productivo (TLS, backups, observabilidad).

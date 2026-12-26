# Resumen — Hammock Productions

> Este documento reemplaza al resumen antiguo (desactualizado). El estado veraz y
> detallado está en [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

Estado al 25 de diciembre de 2026:

- Monorepo con API NestJS (puerto **4001**, Swagger `/docs`), Web Next.js (puerto
  **3001**), servicio de IA FastAPI (puerto **8000**) y paquetes compartidos
  `@hammock/db` (PostgreSQL/Drizzle) y `@hammock/security`.
- Arranque local: `npm install`, `Copy-Item .env.example .env`,
  `npm run db:migrate`, `npm run db:seed`, `npm run build` y `npm start`.
- Verificación: `npm run smoke`, `npm test`, `npm run test:ai`, `npm run test:e2e`.
- Implementado además: pagos Stripe (checkout + webhook con firma), analítica web
  propia, podcasts públicos, procesamiento de imágenes con `sharp`, validación de
  magic bytes, colas BullMQ con fallback, Docker Compose con `migrate` one-shot, CI
  en `.github/workflows/ci.yml` y documentación en `docs/`.
- Pendientes reales: repositorio sin git inicializado, OAuth social y publicación
  automática (dependen de proveedores), firma electrónica cualificada, SMTP real y
  operación productiva (TLS, backups, observabilidad).

Ver [`README.md`](README.md), [`QUICKSTART.md`](QUICKSTART.md) y
[`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

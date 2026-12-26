# Resumen final — Hammock Productions

> Este archivo reemplaza al resumen antiguo, que estaba desactualizado. Para el
> estado real y verificable consulte [`docs/IMPLEMENTACION.md`](docs/IMPLEMENTACION.md).

Al 25 de diciembre de 2026 el repositorio contiene:

- API NestJS (`apps/api`, 24 módulos, puerto 4001, Swagger `/docs`).
- Web Next.js 16 (`apps/web`, puerto 3001 en `npm start`; standalone en 3002 con
  `npm run start:local`).
- Servicio de IA FastAPI (`apps/ai`, puerto 8000, 8 tareas, revisión humana
  obligatoria).
- PostgreSQL/Drizzle (`packages/db`) y seguridad compartida (`packages/security`).
- Pruebas: Jest de seguridad y API (`npm test`), pytest de IA (`npm run test:ai`,
  28 pruebas), Playwright (`npm run test:e2e`) y smoke en vivo (`npm run smoke`).
- Docker Compose con `migrate` one-shot, healthchecks y CI en GitHub Actions.

Pendientes reales: git no inicializado, OAuth social, firma electrónica
cualificada, SMTP real y operación productiva (TLS, backups, observabilidad,
manual de usuario). No se declara terminado nada que dependa de credenciales o
proveedores externos.

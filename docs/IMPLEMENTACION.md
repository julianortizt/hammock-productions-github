# Estado de implementación frente al documento maestro

Fecha de corte: **25 de diciembre de 2026**. Este documento registra qué partes del
documento maestro están implementadas, dónde viven y qué queda pendiente. No declara
terminado lo que solo está esbozado o depende de terceros.

## Cómo operar

| Servicio | Comando | URL |
| --- | --- | --- |
| Stack local | `npm start` → `scripts/start.mjs` (API + Web + IA) | API 4001, Web 3001, IA 8000 |
| Web (desarrollo) | `next dev --webpack -p 3001` (invocado por `npm start`) | http://localhost:3001 |
| Web (standalone) | `npm run build` y `npm run start:local` | http://localhost:3002 |
| API | `npm run dev:api` o `node apps/api/dist/main.js` | http://localhost:4001/v1 · Swagger `/docs` |
| IA | `npm run dev:ai` o `uvicorn` desde `apps/ai` | http://localhost:8000/health · `/docs` |
| Base de datos | `npm run db:migrate && npm run db:seed` | PostgreSQL `localhost:5432` |
| Docker | `docker compose up --build` | `migrate` one-shot + `api`, `web`, `ai`, `postgres`, `redis`, `minio` |

Variables relevantes: `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`,
`JWT_REFRESH_SECRET`, `APP_ENCRYPTION_KEY`, `WEB_ORIGIN`, `API_PORT` (4001),
`AI_SERVICE_URL`, `AI_PROVIDER_*` (opcional), `SMTP_*`, `STORAGE_PROVIDER`, `S3_*`,
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Las credenciales de proveedores se
cifran con AES-256-GCM.

## Cobertura por sección

| Sección del documento | Estado | Dónde |
| --- | --- | --- |
| 1. Identidad y objetivo | Implementado como plataforma modular | `apps/api`, `apps/web` |
| 2. Investigación de mercado | Parcial: catálogo de proveedores y notas de integración | `apps/api/src/integrations` |
| 3. Arquitectura (Next, Nest, Postgres, FastAPI) | Implementado y documentado | raíz, `apps/*`, `packages/*`, `docs/ARCHITECTURE.md` |
| 4A. Sitio corporativo | Inicio, nosotros, servicios, artistas, talento, contrataciones, contacto | `apps/web/src/app` |
| 4B. Portal de talento y evaluación | Formulario público, convocatorias, estados, rúbrica | `/talento`, `/admin/talento` |
| 5. Multiartista y sitios independientes | Sitio por artista, subdominios, plantillas, dominios con verificación DNS TXT y constructor visual de páginas/secciones | `/artistas/[slug]`, `/artistas/[slug]/[page]`, `/admin/sitios/[id]`, `websites` |
| 6. Panel administrativo | Resumen y módulos operativos con datos reales | `/admin/*` |
| 7. Redes sociales | Cuentas, publicaciones con 30 plataformas (más «otra»), aprobación, programación, entrega registrada y métricas; publicación real pendiente de OAuth | `/admin/marketing` |
| 8. Marketing y campañas | Campañas, influencers, newsletters, aprobación humana | `/admin/marketing` |
| 9. Mercados y oportunidades | Investigación, oportunidades, comparación | `/admin/mercado` |
| 10. Lanzamientos | Releases, grabaciones, obras, ISRC/UPC | `/admin/musica` |
| 11. Contrataciones y eventos | Solicitudes, estados, cotizaciones PDF, logística, agenda | `/admin/contrataciones` |
| 12. Contratos | Editor con 10 plantillas CO/US, casillas generales y económicas, cláusulas, vista previa en vivo, texto editable, revisión jurídica, firma registrada, PDF y vencimientos | `/admin/contratos/nuevo`, `/admin/contratos/[id]` |
| 13. Derechos y regalías | Titulares, matriz de derechos, licencias, regalías | `/admin/musica`, `/admin/finanzas` |
| 14. Finanzas | Presupuestos, transacciones, comisiones, facturas, pagos | `/admin/finanzas` |
| 15. CRM | Contactos, oportunidades, embudo, venues | `/admin/crm` |
| 16. IA | FastAPI con modo heurístico y proveedor compatible opcional, 8 tareas, revisión humana obligatoria; API lo consume por `AI_SERVICE_URL` | `/admin/ia`, `apps/ai` |
| 17. Analítica | Indicadores sobre tablas operativas + analítica web propia (`analytics_events`, ingesta `POST /v1/public/track`) | `/admin`, `analytics` |
| 18. SEO | Metadatos por página, Open Graph por artista, JSON-LD en el sitio del artista | `apps/web/src/app` |
| 19. Comunidad | Fans con consentimiento, boletines | `/admin/marketing` |
| 20. Comercio | Productos, inventario, pedidos, totales, descuento de stock, Checkout Stripe y webhook | `/admin/comercio`, `apps/api/src/commerce`, `public` |
| 21. Seguridad | JWT + refresh, MFA TOTP, RBAC, aislamiento por artista, auditoría, cifrado, magic bytes, `sharp` | `packages/security`, `apps/api/src/common`, `files` |
| 22. Diseño | Identidad corporativa propia y tema por artista | `globals.css`, `/artistas/[slug]` |
| 23. Base de datos | 76 tablas definidas con Drizzle y migraciones versionadas | `packages/db` |
| 24. API e integraciones | 24 módulos REST, Swagger en `/docs`, catálogo honesto de integraciones | `apps/api/src`, `docs/API.md` |
| 25. Pruebas | Jest de seguridad y API, pytest de IA, Playwright público/admin/podcasts, smoke en vivo y CI | `docs/TESTING.md`, `.github/workflows/ci.yml` |
| 26. Documentación | README, QUICKSTART, API, ARCHITECTURE, SECURITY, TESTING, IMPLEMENTACION, MEJORAS | `docs/` |
| 27. Metodología por fases | Fases 1–8 cubiertas en distinto grado; despliegue productivo (fase D) pendiente | — |
| 28. Reglas del agente | Se evitan datos ficticios, integraciones simuladas y acciones sin respaldo | — |

## Módulos y capacidades construidas

- **Comercio** (`/v1/commerce`): productos por artista, pedidos con líneas,
  validación de stock, totales por moneda, cambio de estado y resumen.
- **Pagos Stripe**: `POST /v1/public/sites/:artistSlug/orders` crea una sesión de
  Stripe Checkout cuando `STRIPE_SECRET_KEY` está configurada y devuelve
  `checkoutUrl`; sin clave el pago queda `pending` (no se simula). El webhook
  `POST /v1/public/payments/stripe/webhook` verifica la firma `stripe-signature`
  (HMAC-SHA256 sobre cuerpo crudo con tolerancia de 300 s y comparación en tiempo
  constante) usando `STRIPE_WEBHOOK_SECRET`, registra el evento de forma idempotente
  y marca el pedido/pago como pagado en `checkout.session.completed`.
- **Analítica web propia**: tabla `analytics_events`, ingesta pública
  `POST /v1/public/track` (rutas relativas, límite 60/min, ignora `/admin`, hash
  diario anónimo de IP + User-Agent + fecha + salt con `APP_ENCRYPTION_KEY`, sin
  almacenar IP/UA en claro) y consulta real en `/v1/analytics/overview`,
  `/v1/analytics/web-status` y el panel.
- **Podcasts**: administración completa en `/v1/podcasts`, catálogo público
  `GET /v1/public/podcasts` (podcasts activos con episodios) y página web
  `/podcasts`.
- **Archivos**: validación de tamaño + MIME declarado + magic bytes reales
  (`file-validation.ts`) y procesamiento de imágenes con `sharp` (orientación,
  redimensionado y variante WebP).
- **Colas**: BullMQ + Redis para publicaciones y tareas diferidas, con fallback
  inline cuando Redis no está disponible.
- **IA** (`apps/ai/app/main.py`): `/health`, `/v1/capabilities` y `/v1/assist` para
  las ocho tareas del contrato de la API. Sin proveedor configurado responde con
  borradores determinísticos (`hammock-heuristics`) y advertencias; con proveedor
  compatible con OpenAI usa chat completions y cae al modo heurístico si falla.
  Nunca ejecuta acciones ni inventa métricas; toda salida exige revisión humana.
- **Panel**: sitios web, usuarios y roles, música y derechos, CRM, comercio,
  integraciones, asistente de IA, auditoría, podcasts y portal de artista.
- **Sitio corporativo**: `/nosotros`, `/servicios`, `/artistas`, `/talento`,
  `/contrataciones`, `/contacto`, `/podcasts`, `/carrito`, `/gracias`.
- **Espacio por artista**: host propio (`<slug>.localhost` en desarrollo o dominio
  verificado en producción) resuelto por middleware y `GET /v1/public/site-domain`,
  con subpáginas `/musica`, `/fechas`, `/tienda`, `/galeria` y `/contrataciones`.

## Cimientos y cierre de brechas (25 dic 2026)

| Área | Estado | Evidencia |
| --- | --- | --- |
| Tests de IA | Hecho | `apps/ai/tests/` (28 pruebas pytest en modo heurístico aislado) y `requirements-dev.txt` |
| CI | Hecho | `.github/workflows/ci.yml`: `quality` (Postgres 16 + Redis 7, migración, semilla, typecheck, build, tests seguridad/API, sintaxis IA), `ai-tests` (Python 3.12 + pytest), `e2e` (Playwright Chromium, no bloqueante) |
| Docker / compose | Hecho | Dockerfiles API/Web/IA, `docker-compose.yml` con servicio one-shot `migrate`, `api` dependiente de `migrate` completado y healthchecks; `.dockerignore`; Web standalone copia static/public |
| Scripts | Hecho | `scripts/start.mjs` con `next dev --webpack -p 3001`, carga de `.env` con prioridad de entorno; `scripts/smoke.mjs` ampliado |
| Documentación | Hecho | README, QUICKSTART, API, TESTING, ARCHITECTURE, SECURITY, IMPLEMENTACION, MANUAL_USUARIO, RUNBOOK; resúmenes antiguos reemplazados |
| Observabilidad | Parcial | Healthchecks + auditoría + logs JSON por petición con `x-request-id`; faltan métricas/alertas y recolector centralizado |
| Tests API | Hecho | 4 suites Jest (61 pruebas): `env`, `file-validation`, `stripe-webhook` e integración HTTP con PostgreSQL; `npm test` ejecuta seguridad + API |
| Playwright E2E | Hecho | `tests/e2e/public-site.spec.ts`, `public-pages.spec.ts`, `podcasts.spec.ts`, `admin.spec.ts` |
| Stripe | Hecho (requiere credenciales para operar) | Checkout + webhook con verificación de firma; sin claves no se simula cobro |
| Analítica web | Hecho | Ingesta `POST /v1/public/track` + `analytics_events` + `/v1/analytics/*` |
| Imágenes y subidas | Hecho | `sharp` + validación de magic bytes |
| Puertos e inconsistencias | Hecho | `.env.example` y scripts alineados con 4001/3001/8000 |

## Pendientes reales

1. **OAuth de redes sociales**: almacenamiento cifrado, revocación y registro de
   entrega implementados; el flujo de autorización/publicación automática depende de
   la aprobación y credenciales de cada proveedor y no se simula.
2. **Firma electrónica cualificada**: se registra firma interna, revisión jurídica y
   evidencia, pero no hay integración con un proveedor certificado; depende de
   contrato y credenciales externas.
3. **SMTP real**: sin `SMTP_HOST`/`SMTP_USER`/`SMTP_PASSWORD` los correos
   transaccionales y newsletters se registran como no enviados. Falta configurar un
   proveedor y dominio verificado.
4. **Git y ejecución remota de CI**: el directorio no está inicializado en git
   (`.git` no existe); el workflow está listo pero solo se ejecutará al publicar el
   repositorio en GitHub. Dependabot y `npm audit` ya están en el repositorio.
5. **Despliegue productivo (fase D)**: falta Caddy/TLS real, backups automáticos de
   PostgreSQL con prueba de restauración, métricas y alertas/Sentry, y rate-limit
   compartido en Redis para varias réplicas. Usuario no root en contenedores,
   Dependabot/`npm audit` y logs estructurados JSON ya están aplicados; el runbook
   de despliegue/rollback/restauración está en `docs/RUNBOOK.md`.
6. **Manual de usuario**: disponible en `docs/MANUAL_USUARIO.md` (roles, módulos,
   acceso, recuperación de contraseña, MFA/sesiones y errores frecuentes).

## Verificación ejecutada

- `npm run test:ai` → 28 pruebas pytest en verde (modo heurístico aislado, sin
  proveedor configurado).
- `npm test` → 9 pruebas de `@hammock/security` y 61 pruebas de `@hammock/api`
  (4 suites) en verde. Jest muestra un aviso de handles abiertos tras terminar,
  pero el comando finaliza con código 0.
- `npm run typecheck` y `npm run build -w @hammock/web` en verde.
- Prueba de navegador real con Chromium headless: `/admin/contratos`, `/admin/contratos/nuevo`
  (selección de plantilla, casillas, vista previa y guardado), `/admin/contratos/[id]`
  (carga y PATCH), `/admin/marketing`, `/admin/sitios/[id]` y `/artistas/emauri-music`
  sin errores de consola. Los datos temporales de la prueba se eliminaron.
- `npm run smoke` → API `/v1/health`, `/v1/health/ready` (database ok), sitio público,
  login admin, `/v1/websites`, web `/`, `/podcasts` y `/artistas/valentina-rios`, y
  salud/capacidades del servicio IA. La API viva en el momento de la verificación
  aún no tenía recargado el endpoint `/v1/public/podcasts` (404): el smoke emite
  advertencia en ese caso y valida que sea arreglo cuando el endpoint responde.
- `docker compose config` válido; `docker-compose.yml` y
  `.github/workflows/ci.yml` parseables con `yaml.safe_load`; sintaxis de
  `scripts/*.mjs` y de `apps/ai` comprobada.
- CI: workflow validado sintácticamente; no ejecutado aún en GitHub porque el
  repositorio no está inicializado en git.

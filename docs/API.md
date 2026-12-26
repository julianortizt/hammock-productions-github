# API — Catálogo de endpoints

- **Base URL local:** `http://localhost:4001/v1`
- **Swagger UI (fuente de verdad del contrato):** `http://localhost:4001/docs`
  (desactivable con `SWAGGER_ENABLED=false`)
- **OpenAPI del servicio IA:** `http://localhost:8000/docs`
- Formato JSON; los endpoints protegidos requieren `Authorization: Bearer <accessToken>`.
- La API valida DTOs con `whitelist: true` y `forbidNonWhitelisted: true` (campos no
  declarados producen `400`).
- Prefijo global `v1`. Todas las rutas de esta página lo omiten en los títulos de
  módulo cuando se indica el prefijo.

Leyenda de acceso: **Público** = sin token (`@Public()`); **Permiso** = requiere JWT
válido y el permiso indicado mediante `@RequirePermissions`.

## Salud (Health)

| Método y ruta | Acceso | Descripción |
| --- | --- | --- |
| `GET /v1/health` | Público | Liveness: `{ status: "ok", service: "api", timestamp }`. |
| `GET /v1/health/ready` | Público | Readiness: comprueba `SELECT 1` en PostgreSQL (`checks.database` = `ok` o `error`), estado de la cola/Redis (`checks.jobs`), IA, almacenamiento y SMTP. Devuelve `status: "ready"` o `"degraded"`. |

## Público (sin autenticación)

Los endpoints públicos aceptan `Host` (subdominio de artista) y `?org=<slug>` para
resolver la organización; aplican throttling por endpoint.

| Método y ruta | Descripción |
| --- | --- |
| `GET /v1/public/site-domain?host=<host>` | Resuelve un host/dominio verificado a un artista. |
| `GET /v1/public/roster` | Artistas y organización visibles públicamente. |
| `GET /v1/public/sites/:artistSlug` | Sitio publicado del artista: páginas, secciones, eventos y tienda (`store`). |
| `POST /v1/public/sites/:artistSlug/orders` | Crea un pedido público con líneas (`productId`, `quantity`) y datos del cliente. Valida stock y totales; con Stripe configurado devuelve `checkoutUrl` y el pago queda `pending`. |
| `GET /v1/public/talent/calls` | Convocatorias de talento abiertas. |
| `POST /v1/public/talent/applications` | Aplica a una convocatoria pública. |
| `POST /v1/public/bookings` | Solicita una reserva/contratación. |
| `POST /v1/public/fans` | Suscripción de fan con consentimiento. |
| `POST /v1/public/contact` | Mensaje de contacto corporativo. |
| `GET /v1/public/podcasts` | Catálogo público de podcasts activos con sus episodios publicados. Devuelve un arreglo JSON (`[]` si no hay contenido). |
| `POST /v1/public/track` | Ingesta de analítica web propia (eventos/vistas de página) con límites de tasa y sin datos personales; alimenta los indicadores de analítica. |
| `POST /v1/public/payments/stripe/webhook` | Webhook de Stripe (`Stripe-Signature`, cuerpo crudo, `200`). Verifica la firma HMAC con `STRIPE_WEBHOOK_SECRET` (tolerancia 300 s); si falta el secreto responde `503`, y si la firma o el payload son inválidos `400`. En `checkout.session.completed` marca el pedido `pending` como `paid`, guarda la referencia de pago y crea una notificación; es idempotente (`alreadyProcessed: true` si ya estaba pagado). |

### Ejemplo de pedido público (vía proxy web `/api/public`)

```bash
curl -s -X POST http://localhost:3001/api/public/sites/valentina-rios/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerName":"Cliente","customerEmail":"cliente@example.com","country":"CO","city":"Bogotá","items":[{"productId":"<id>","quantity":1}]}'
```

Sin `STRIPE_SECRET_KEY` el pago queda `pending` (no se simula cobro). Con
`STRIPE_SECRET_KEY` se crea una sesión de Checkout y se devuelve `checkoutUrl`; el
webhook confirma el pago.

## Autenticación (`/v1/auth`)

| Método y ruta | Acceso | Descripción |
| --- | --- | --- |
| `POST /v1/auth/login` | Público | Login con `email`, `password`, `orgSlug`; devuelve `accessToken` y refresh. Si MFA está activo exige el código TOTP. |
| `POST /v1/auth/refresh` | Público (refresh token) | Rota el refresh token y emite un nuevo access token. |
| `POST /v1/auth/logout` | Autenticado | Cierra la sesión y revoca el refresh token. |
| `GET /v1/auth/me` | Autenticado | Usuario actual, organización, roles y permisos. |
| `GET /v1/auth/sessions` | Autenticado | Sesiones activas del usuario. |
| `POST /v1/auth/mfa/setup` | Autenticado | Genera secreto TOTP y URI de enrolamiento. |
| `POST /v1/auth/mfa/enable` | Autenticado | Confirma y activa MFA. |
| `POST /v1/auth/mfa/disable` | Autenticado | Desactiva MFA con verificación. |
| `POST /v1/auth/password/request-reset` | Público | Solicita restablecimiento de contraseña (requiere SMTP para envío real). |
| `POST /v1/auth/password/confirm-reset` | Público | Confirma el restablecimiento con token. |

## Módulos administrativos

Todos requieren JWT y el permiso indicado (el catálogo completo de permisos por rol
está en Swagger y en `GET /v1/permissions`).

### Usuarios y roles

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/users`, `POST /v1/users` | `user:read` / `user:write` |
| `PATCH /v1/users/:id` | `user:write` |
| `GET /v1/roles`, `POST /v1/roles` | `user:read` / `user:write` |
| `GET /v1/permissions` | `user:read` |

### Artistas

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/genres` | `artist:read` |
| `GET /v1/artists`, `GET /v1/artists/:id` | `artist:read` |
| `POST /v1/artists`, `PATCH /v1/artists/:id` | `artist:write` |
| `POST /v1/artists/:id/team` | `artist:write` |
| `DELETE /v1/artists/:id/team/:memberId` | `artist:write` |

### Talento y convocatorias

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/talent/calls`, `POST /v1/talent/calls` | `talent:read` / `talent:write` |
| `GET /v1/talent/applications`, `GET /v1/talent/applications/:id` | `talent:read` |
| `PATCH /v1/talent/applications/:id/status` | `talent:write` |
| `POST /v1/talent/applications/:id/evaluations` | `talent:write` |
| `POST /v1/talent/applications/:id/auditions` | `talent:write` |
| `GET /v1/talent/criteria`, `PUT /v1/talent/criteria` | `talent:read` / `talent:write` |

### Sitios web por artista

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/website-templates`, `POST /v1/website-templates` | `website:read` / `website:write` |
| `GET /v1/websites`, `POST /v1/websites` | `website:read` / `website:write` |
| `GET /v1/websites/:id`, `PATCH /v1/websites/:id` | `website:read` / `website:write` |
| `POST /v1/websites/:id/pages`, `PATCH /v1/websites/:id/pages/:pageId`, `DELETE /v1/websites/:id/pages/:pageId` | `website:write` |
| `PUT /v1/websites/:id/pages/:pageId/sections` | `website:write` |
| `POST /v1/websites/:id/publish` | `website:publish` |
| `GET /v1/websites/:id/versions` | `website:read` |
| `POST /v1/websites/:id/versions/:versionId/restore` | `website:write` |
| `POST /v1/websites/:id/apply-template/:templateId` | `website:write` |
| `POST /v1/websites/:id/domains`, `POST /v1/websites/:id/domains/:domainId/verify` | `website:write` |
| `DELETE /v1/websites/:id/domains/:domainId` | `website:write` |

### Música y derechos

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/music/releases`, `POST /v1/music/releases` | `music:read` / `music:write` |
| `GET /v1/music/recordings`, `POST /v1/music/recordings` | `music:read` / `music:write` |
| `GET /v1/music/works`, `POST /v1/music/works` | `music:read` / `music:write` |
| `GET /v1/music/rights-holders`, `POST /v1/music/rights-holders` | `royalty:read` / `royalty:write` |
| `GET /v1/music/rights-assignments`, `POST /v1/music/rights-assignments` | `royalty:read` / `royalty:write` |
| `GET /v1/music/licenses`, `POST /v1/music/licenses` | `royalty:read` / `royalty:write` |

### Contrataciones y eventos

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/bookings`, `POST /v1/bookings` | `booking:read` / `booking:write` |
| `GET /v1/bookings/:id` | `booking:read` |
| `PATCH /v1/bookings/:id/status` | `booking:write` |
| `POST /v1/bookings/:id/quotes` | `finance:write` |
| `POST /v1/bookings/:id/quotes/:quoteId/accept` | `booking:write` |
| `POST /v1/bookings/:id/logistics` | `booking:write` |
| `GET /v1/events` | `booking:read` |

### Contratos

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/contracts/templates`, `POST /v1/contracts/templates` | `contract:read` / `contract:write` |
| `GET /v1/contracts`, `GET /v1/contracts/expiring` | `contract:read` |
| `POST /v1/contracts/preview` | `contract:read` |
| `POST /v1/contracts` | `contract:write` |
| `GET /v1/contracts/:id`, `PATCH /v1/contracts/:id` | `contract:read` / `contract:write` |
| `GET /v1/contracts/:id/pdf` | `contract:read` |
| `POST /v1/contracts/:id/legal-review` | `contract:legal_review` |
| `POST /v1/contracts/:id/sign` | `contract:sign` |
| `PATCH /v1/contracts/:id/status` | `contract:write` |

El seed crea 10 plantillas de sistema (5 Colombia, 5 Estados Unidos) con campos
`{{variable}}`: representación/management, edición musical, sincronización,
grabación fonográfica y presentación en vivo. `POST /v1/contracts/preview`
sustituye las variables enviadas y muestra las vacías como `[clave]`; no guarda
nada. `POST`/`PATCH` aceptan `templateId`, `variables` y `renderedBody` (texto
editable manualmente). Las variables obligatorias vacías hacen fallar el guardado
con 400.

La firma registrada es interna (evidencia y trazabilidad); no constituye firma
electrónica cualificada de terceros.

### CRM

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/crm/contacts`, `POST /v1/crm/contacts` | `crm:read` / `crm:write` |
| `GET /v1/crm/contacts/:id`, `PATCH /v1/crm/contacts/:id` | `crm:read` / `crm:write` |
| `GET /v1/crm/opportunities`, `POST /v1/crm/opportunities` | `crm:read` / `crm:write` |
| `PATCH /v1/crm/opportunities/:id` | `crm:write` |
| `GET /v1/crm/pipeline` | `crm:read` |
| `GET /v1/crm/venues`, `POST /v1/crm/venues` | `crm:read` / `crm:write` |

### Marketing y redes

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/marketing/campaigns`, `GET /v1/marketing/campaigns/summary` | `campaign:read` |
| `POST /v1/marketing/campaigns`, `PATCH /v1/marketing/campaigns/:id/status` | `campaign:write` |
| `POST /v1/marketing/campaigns/:id/approve` | `campaign:approve` |
| `GET /v1/marketing/social-accounts`, `POST /v1/marketing/social-accounts` | `social:read` / `social:write` |
| `GET /v1/marketing/publications`, `POST /v1/marketing/publications` | `social:read` / `social:write` |
| `POST /v1/marketing/publications/:id/approve` | `social:approve` |
| `POST /v1/marketing/publications/:id/schedule` | `social:write` |
| `POST /v1/marketing/publications/:id/deliver` | `social:publish` |
| `GET /v1/marketing/influencers`, `POST /v1/marketing/influencers` | `marketing:read` / `marketing:write` |
| `GET /v1/marketing/metrics`, `POST /v1/marketing/metrics` | `analytics:read` / `analytics:write` |
| `GET /v1/marketing/fans` | `marketing:read` |
| `GET /v1/marketing/newsletters`, `POST /v1/marketing/newsletters` | `marketing:read` / `marketing:write` |
| `POST /v1/marketing/newsletters/:id/send` | `marketing:write` |

La entrega en redes registra la acción y requiere credenciales/OAuth verificados del
proveedor; la entrega de newsletters requiere `SMTP_*`.

### Finanzas

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/finance/dashboard` | `finance:read` |
| `GET /v1/finance/budgets`, `POST /v1/finance/budgets` | `finance:read` / `finance:write` |
| `GET /v1/finance/transactions`, `POST /v1/finance/transactions` | `finance:read` / `finance:write` |
| `GET /v1/finance/commissions`, `POST /v1/finance/commissions` | `finance:read` / `finance:write` |
| `POST /v1/finance/commissions/:id/approve` | `finance:approve` |
| `GET /v1/finance/invoices`, `POST /v1/finance/invoices` | `finance:read` / `finance:write` |
| `POST /v1/finance/payments` | `finance:write` |

### Mercado y oportunidades

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/market/research`, `POST /v1/market/research` | `market:read` / `market:write` |
| `GET /v1/market/opportunities`, `POST /v1/market/opportunities` | `market:read` / `market:write` |
| `PATCH /v1/market/opportunities/:id/status` | `market:write` |
| `GET /v1/market/compare` | `market:read` |

### Comercio

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/commerce/summary` | `product:read` |
| `GET /v1/commerce/products`, `POST /v1/commerce/products` | `product:read` / `product:write` |
| `PATCH /v1/commerce/products/:id` | `product:write` |
| `GET /v1/commerce/orders`, `POST /v1/commerce/orders` | `product:read` / `product:write` |
| `PATCH /v1/commerce/orders/:id/status` | `product:write` |

### Podcasts (administración)

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/podcasts`, `GET /v1/podcasts/:id` | `podcast:read` |
| `POST /v1/podcasts`, `PATCH /v1/podcasts/:id`, `DELETE /v1/podcasts/:id` | `podcast:write` |
| `GET /v1/podcasts/:id/episodes`, `POST /v1/podcasts/:id/episodes` | `podcast:read` / `podcast:write` |
| `PATCH /v1/podcasts/:id/episodes/:episodeId`, `DELETE /v1/podcasts/:id/episodes/:episodeId` | `podcast:write` |

### Notificaciones y auditoría

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/notifications` | Autenticado (propias de la organización/usuario) |
| `POST /v1/notifications` | `notification:write` |
| `POST /v1/notifications/:id/read`, `POST /v1/notifications/read-all` | Autenticado |
| `GET /v1/audit-logs` | `audit:read` |
| `GET /v1/audit`, `GET /v1/audit/summary` | `audit:read` |

### Analítica

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/analytics/overview` | `analytics:read` |
| `GET /v1/analytics/metrics`, `POST /v1/analytics/metrics` | `analytics:read` / `analytics:write` |
| `GET /v1/analytics/web-status` | `analytics:read` |

La analítica web propia se alimenta con `POST /v1/public/track` y se consulta a
través de estos endpoints; no se presentan métricas inventadas.

### Archivos

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/files`, `POST /v1/files` | `file:read` / `file:write` |
| `GET /v1/files/:id/download` | `file:read` |
| `DELETE /v1/files/:id` | `file:write` |

Las subidas validan tamaño, MIME declarado y magic bytes reales, y las imágenes se
procesan con `sharp` (miniaturas/variantes WebP) cuando aplica.

### Integraciones

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/integrations/catalog`, `GET /v1/integrations` | `integration:read` |
| `POST /v1/integrations/:provider/credentials` | `integration:write` |
| `POST /v1/integrations/:provider/test` | `integration:write` |
| `DELETE /v1/integrations/:provider` | `integration:write` |

Las credenciales se cifran con AES-256-GCM antes de guardarse y nunca se devuelven
en claro.

### Asistente de IA (a través de la API)

| Método y ruta | Permiso |
| --- | --- |
| `GET /v1/ai/status` | `ai:read` |
| `POST /v1/ai/assist` (límite 20/min) | `ai:use` |

`POST /v1/ai/assist` reenvía la tarea al servicio FastAPI (`AI_SERVICE_URL`) y
devuelve el borrador con `humanApprovalRequired: true` y `disclaimer`. Si el
servicio no está configurado o no responde, devuelve `503/502`; no simula contenido.

## Servicio de IA (FastAPI, puerto 8000)

| Método y ruta | Descripción |
| --- | --- |
| `GET /health` | Estado: `status`, `service`, `version`, `providerConfigured`, `mode` (`heuristic` o `provider`), `humanReviewRequired: true`. |
| `GET /v1/capabilities` | Lista las 8 tareas, `decisionSupport: true`, `humanReviewRequired: true` y limitaciones. |
| `POST /v1/assist` | Genera un borrador para una tarea. |

Contrato de `POST /v1/assist`:

```json
{
  "task": "artist_bio",
  "input": "Texto de entrada (5 a 8000 caracteres)",
  "context": { "artist": { "stageName": "Valentina Ríos", "city": "Bogotá", "country": "Colombia" } },
  "locale": "es",
  "requestedBy": "usuario@hammock.local"
}
```

Respuesta `200`:

```json
{
  "task": "artist_bio",
  "provider": "hammock-heuristics",
  "model": "deterministic-v1",
  "mode": "heuristic",
  "content": "Borrador...",
  "warnings": ["Borrador generado con plantillas determinísticas...", "Verifica cifras, fechas y declaraciones antes de publicar o firmar."]
}
```

Tareas válidas (8): `artist_bio`, `press_release`, `social_caption`,
`campaign_ideas`, `email_draft`, `contract_summary`, `talent_summary`, `market_brief`.

Errores de validación:

- `422`: `input` con menos de 5 caracteres, más de 8000, tarea inexistente o campos
  requeridos ausentes.
- `413`: `input` que supera el límite operativo configurado
  (`AI_PROVIDER_MAX_INPUT_CHARS`) cuando este es menor que el del esquema.

El servicio nunca ejecuta publicaciones, pagos, correos ni firmas: solo devuelve
texto y advertencias para revisión humana.

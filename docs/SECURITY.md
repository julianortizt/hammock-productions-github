# Seguridad

Este documento describe los controles implementados y también lo que sigue pendiente.
No declara cumplimiento normativo ni certificaciones que no existen.

## Autenticación y sesiones

- Login con email + contraseña + `orgSlug` (`POST /v1/auth/login`); devuelve access
  token JWT de corta duración (`JWT_ACCESS_TTL`, por defecto 15m) y refresh token
  (`JWT_REFRESH_TTL_DAYS`, por defecto 30 días).
- Refresh tokens rotativos con sesiones persistidas (`GET /v1/auth/sessions`);
  `POST /v1/auth/logout` revoca la sesión.
- MFA TOTP (`otplib`) con `mfa/setup`, `mfa/enable`, `mfa/disable`; el secreto se
  cifra en reposo.
- Recuperación de contraseña con token de un solo uso (`password/request-reset`,
  `password/confirm-reset`). El envío real del correo depende de `SMTP_*`.
- Contraseñas con hash scrypt (parámetros versionados) y longitud mínima de 10
  caracteres (`packages/security/src/password.ts`).

## Autorización (RBAC y aislamiento)

- Cada endpoint protegido declara `@RequirePermissions('recurso:accion')`, por
  ejemplo: `user:write`, `artist:read`, `artist:write`, `website:read`,
  `website:publish`, `product:read`, `product:write`, `booking:read`, `booking:write`,
  `contract:read`, `contract:write`, `contract:legal_review`, `contract:sign`,
  `finance:read`, `finance:write`, `finance:approve`, `talent:read`, `talent:write`,
  `music:read`, `music:write`, `royalty:read`, `royalty:write`, `market:read`,
  `market:write`, `marketing:read`, `marketing:write`, `campaign:read`,
  `campaign:write`, `campaign:approve`, `social:read`, `social:write`,
  `social:approve`, `social:publish`, `crm:read`, `crm:write`, `podcast:read`,
  `podcast:write`, `notification:write`, `analytics:read`, `analytics:write`,
  `audit:read`, `file:read`, `file:write`, `integration:read`, `integration:write`,
  `ai:read`, `ai:use`.
- Guards globales en orden: `ThrottlerGuard` → `AuthGuard` → `PermissionsGuard`.
  Los endpoints públicos se declaran explícitamente con `@Public()`.
- `AccessService` valida la organización del usuario y el aislamiento por artista:
  un usuario de una organización no puede leer ni modificar recursos de otra o de
  artistas no autorizados (`403`/`404`).
- El panel web usa proxies same-origin (`/api/auth`, `/api/proxy`, `/api/public`) con
  cookie `secure` en producción; la API interna no se expone al navegador.

## Validación y protección HTTP

- `ValidationPipe` global con `whitelist: true`, `forbidNonWhitelisted: true`,
  `transform: true` y `enableImplicitConversion`; los DTOs usan `class-validator`.
- Helmet con `crossOriginResourcePolicy: cross-origin` (recursos entre orígenes).
- CORS restringido a `WEB_ORIGIN` (lista separada por comas) con credenciales,
  métodos `GET, POST, PATCH, PUT, DELETE, OPTIONS` y cabeceras
  `Content-Type, Authorization`.
- Prefijo global `v1`; Swagger en `/docs` (desactivable con `SWAGGER_ENABLED=false`
  en producción).
- `cookie-parser` y `trust proxy` configurado para obtener la IP real detrás de
  proxy.
- Cabeceras de seguridad en la web (`next.config.ts`): `X-Content-Type-Options:
  nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options:
  DENY`, `Permissions-Policy` restrictiva y `poweredByHeader: false`.
- Throttling global (`THROTTLE_LIMIT`/`THROTTLE_TTL_MS`) y límites específicos por
  endpoint, más estrictos en login, endpoints públicos de escritura (pedidos,
  reservas, contacto, postulaciones) y `/v1/ai/assist` (20/min).

## Secretos y cifrado

- Al arrancar, `apps/api/src/config/env.ts` exige `DATABASE_URL`,
  `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` y `APP_ENCRYPTION_KEY`; valida que los
  JWT tengan al menos 32 caracteres y que la clave de cifrado sea base64 de 32
  bytes. Si faltan o son inválidos, la API no arranca.
- Credenciales de integraciones (email, Stripe, OAuth, etc.) se cifran con
  AES-256-GCM (`packages/security/src/crypto.ts`, formato con `iv`, `authTag`,
  `keyVersion`) y nunca se devuelven en claro por la API.
- Tokens aleatorios URL-safe y hashes SHA-256 para tokens de sesión/reset.
- `.env` y `.env.*` están en `.gitignore` y `.dockerignore`; `.env.example` solo
  contiene valores de desarrollo.
- Generación de secretos: `npm run secrets`.
- El servicio de IA usa `SecretStr` para `AI_PROVIDER_API_KEY` y nunca la expone en
  logs ni respuestas; el modo heurístico no requiere credenciales.

## Archivos y subidas

- `POST /v1/files` valida tamaño y tipo declarado, y comprueba los **magic bytes**
  reales del contenido (`file-validation.ts`: PNG, JPEG, WebP, GIF, PDF, etc.),
  rechazando archivos cuyo contenido no coincide con el MIME declarado.
- Las imágenes se procesan con `sharp` (orientación, redimensionado/limitación de
  dimensiones y variante WebP) antes de persistirlas.
- El almacenamiento puede ser local (`STORAGE_LOCAL_DIR`) o S3/MinIO; los archivos
  se descargan solo con permiso `file:read` y aislamiento por organización/artista.

## Auditoría y trazabilidad

- `AuditInterceptor` registra acciones sensibles (usuario, organización, acción,
  recurso, resultado) en la tabla de auditoría; consulta en `/v1/audit`,
  `/v1/audit/summary` y `/v1/audit-logs`.
- Los endpoints públicos validan campos requeridos y aplican throttling; la
  escritura de secciones del sitio requiere permisos de escritura.
- Eventos de Stripe se registran de forma idempotente tras verificar la firma del
  webhook.

## IA con revisión humana

- El servicio de IA es solo de apoyo a decisiones: todas las respuestas incluyen
  `humanReviewRequired: true` / advertencias, y `/v1/capabilities` declara que no
  consulta plataformas externas, no inventa métricas y no ejecuta publicaciones,
  pagos ni acciones contractuales.
- La API añade `humanApprovalRequired: true` y `disclaimer` en `/v1/ai/assist`.
- Si el proveedor LLM falla o no está configurado, se usa el generador heurístico
  local (nunca se simula una respuesta de proveedor).

## Riesgos y pendientes conocidos

- **Repositorio sin git inicializado**: no hay historial ni control de versiones
  activo; debe inicializarse y añadirse Dependabot/auditoría de dependencias.
- **Credenciales demo**: `admin@hammock.local` / `CambieEstaClave1!` y los secretos
  de `.env.example` son solo para desarrollo; deben rotarse antes de exponer.
- **OAuth social**: las credenciales se guardan cifradas, pero el flujo de
  autorización/publicación real depende de cada proveedor y no está activo.
- **SMTP**: sin `SMTP_HOST`/`SMTP_USER` los correos no se envían (quedan
  registrados como no enviados).
- **Firma electrónica**: la firma registrada es evidencia interna; no es firma
  cualificada de un proveedor certificado.
- **Swagger**: queda expuesto por defecto en `/docs`; en producción conviene
  `SWAGGER_ENABLED=false` o protegerlo en el proxy.
- **Contenedores**: los Dockerfiles no cambian a usuario no root; valorar usuario
  sin privilegios y límites de recursos en producción.
- **Observabilidad y backups**: no hay logs estructurados centralizados, métricas,
  alertas ni backup automático verificado de PostgreSQL; el plan está en
  `docs/MEJORAS.md`.
- **Rate limit distribuido**: el throttler usa almacenamiento en memoria por
  instancia; con varias réplicas de API se necesita un store compartido (Redis).

## Referencias

- [`docs/API.md`](API.md) — endpoints y permisos.
- [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) — arquitectura.
- [`docs/TESTING.md`](TESTING.md) — pruebas de seguridad y CI.
- [`docs/MEJORAS.md`](MEJORAS.md) — hoja de ruta y estado de cierre.

# Runbook de operación y despliegue — Hammock Productions

Guía para desplegar, operar, respaldar y recuperar el stack. Aplica a un Droplet
o VM con Docker Compose delante de TLS (Caddy o proxy equivalente).

## 1. Arquitectura de despliegue

```
Internet → Caddy (80/443, TLS)
  ├─ web (Next.js standalone, 3001 interno)
  ├─ api (NestJS, 4001 interno)
  └─ ai (FastAPI, 8000 interno)
        ├─ postgres (volumen persistente)
        ├─ redis (colas BullMQ)
        └─ minio/spaces (opcional, archivos)
```

Solo Caddy expone puertos públicos. La web llega a la API por
`API_INTERNAL_URL=http://api:4001`; la API llega a la IA por
`AI_SERVICE_URL=http://ai:8000`. La API nunca se publica directamente.

## 2. Primera puesta en marcha

1. Instalar Docker y Docker Compose en el servidor.
2. Copiar el proyecto y crear `.env` a partir de `.env.example`.
3. Generar secretos con `npm run secrets` (o equivalente) y fijarlos en `.env`:
   `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `APP_ENCRYPTION_KEY`,
   `AI_SERVICE_TOKEN`.
4. Ajustar: `NODE_ENV=production`, `WEB_ORIGIN=https://panel.ejemplo.com`,
   `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL`, `DATABASE_URL`,
   `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` (clave fuerte nueva), `SMTP_*`,
   `STORAGE_PROVIDER` y `S3_*`.
5. Levantar: `docker compose up -d --build`.
   El servicio `migrate` ejecuta migraciones y semilla y debe terminar con
   código 0; `api` espera a `migrate` y a que PostgreSQL/Redis estén sanos.
6. Verificar: `docker compose ps`, `curl -f https://panel.ejemplo.com/` y
   `GET /v1/health/ready` (a través del proxy interno o túnel SSH).

## 3. Verificación de salud

| Comprobación | Comando / endpoint | Esperado |
| --- | --- | --- |
| Liveness API | `GET /v1/health` | `{ status: "ok" }` |
| Readiness API | `GET /v1/health/ready` | `status: "ready"`; `checks.database: "ok"` |
| Salud IA | `GET http://ai:8000/health` | `status: "ok"` |
| Web | `GET /` | HTTP 200 |
| Smoke completo | `npm run smoke` | `Smoke OK` |

Las peticiones a la API registran una línea JSON por solicitud en stdout con
`requestId`, método, ruta (sin query), estado, duración, `userId` y `orgId`.
El header `x-request-id` se devuelve al cliente para correlación. Los logs no
incluyen cuerpos, tokens ni cabeceras de autorización.

## 4. Operación y mantenimiento

- **Bitácora de auditoría:** `/admin/auditoria` o `GET /v1/audit`. Acciones
  `POST/PUT/PATCH/DELETE` se registran con actor, entidad, IP y agente.
- **Colas:** `GET /v1/health/ready` → `checks.jobs.mode` (`bullmq` o `inline`).
  Sin Redis la API usa ejecución inline; las tareas programadas se ejecutan al
  enqueue.
- **Rate limit:** el throttler de Nest limita por IP (`THROTTLE_TTL_MS`,
  `THROTTLE_LIMIT`). Detrás de varios nodos, exponer límites en el proxy o
  compartir Redis antes de escalar horizontalmente.
- **Correo:** sin `SMTP_*` los envíos se registran como `delivered: false`
  (`smtp_not_configured`). No hay envío simulado.
- **Pagos:** sin `STRIPE_*` los pedidos quedan `pending`. El webhook
  `/v1/public/payments/stripe/webhook` requiere firma y es idempotente.
- **Archivos:** con `STORAGE_PROVIDER=s3` usar bucket privado; el tamaño máximo
  es 25 MB y se validan magic bytes + procesamiento de imágenes con `sharp`.

## 5. Respaldos y restauración

### Respaldo lógico de PostgreSQL

```bash
# Diario (cron 03:15 UTC), retención sugerida 14 días + copia semanal a Spaces
pg_dump "$DATABASE_URL" -Fc -f /backups/hammock_$(date +%F_%H%M).dump
aws s3 cp /backups/hammock_$(date +%F_%H%M).dump s3://<bucket>/backups/ \
  --endpoint-url "$S3_ENDPOINT"
```

### Restauración (probar en staging al menos una vez al mes)

```bash
# 1. Detener api y web
docker compose stop api web
# 2. Recrear la base (destructivo; confirmar destino)
createdb -h <host> -U <user> hammock_restore
pg_restore -d hammock_restore --no-owner --clean --if-exists backup.dump
# 3. Apuntar DATABASE_URL a la base restaurada y arrancar
docker compose up -d api web
curl -fsS http://api:4001/v1/health/ready
```

### Archivos

- Con S3/MinIO: copia versionada del bucket o política de replicación.
- Con almacenamiento local: respaldar el volumen `var/uploads` junto con la base
  para mantener consistencia de `files.storage_key`.

## 6. Despliegue de una nueva versión

1. Construir imágenes: `docker compose build`.
2. Ejecutar migraciones: `docker compose run --rm migrate`.
   (Los cambios de esquema deben ser compatibles hacia atrás; migrar antes de
   reemplazar contenedores).
3. Reemplazar servicios: `docker compose up -d api web ai`.
4. Verificar `/v1/health/ready`, `npm run smoke` y revisar logs (`docker compose
   logs -f --tail=200 api`).
5. Si hay error, ejecutar rollback (sección 7).

## 7. Rollback

- **Aplicación:** `git checkout <tag-anterior>` (cuando exista repo) o volver a
  la imagen etiquetada anterior, y `docker compose up -d --build`.
- **Esquema:** preferir migraciones compatibles; si una migración es
  incompatible, detener `api`, restaurar el último `pg_dump` previo y arrancar la
  versión anterior. Nunca editar migraciones ya aplicadas en producción.
- **Semilla:** no ejecutar `db:seed` en producción para reintroducir datos demo;
  usar `SEED_DEMO=false` y el usuario administrador real.

## 8. Incidentes frecuentes

| Incidente | Diagnóstico | Mitigación |
| --- | --- | --- |
| `/v1/health/ready` = `degraded` | `checks.database = error` | Verificar Postgres, `DATABASE_URL`, credenciales y espacio en disco; reiniciar `api` tras corregir. |
| 502 desde la web | `API_INTERNAL_URL` o contenedor `api` caído | `docker compose ps`, logs de `api`, revisar red interna. |
| Emails marcados `smtp_not_configured` | Falta configuración SMTP | Definir `SMTP_*` y `SMTP_FROM` con dominio verificado; reintentar envío. |
| Pagos no se confirman | Firma o secreto del webhook incorrecto | Verificar `STRIPE_WEBHOOK_SECRET` y que el cuerpo crudo llegue sin modificar. |
| Errores 500 en un módulo | Revisar log JSON por `requestId` | Correlacionar petición y stack trace; riesgo de datos: restaurar respaldo. |
| Colas no procesan | Redis caído | La API cae a modo `inline`; revisar `checks.jobs` y levantar Redis. |
| Disco lleno por uploads | Volumen de archivos | Limpiar archivos huérfanos o mover a S3; ampliar volumen. |

## 9. Endurecimiento pendiente para producción

- TLS automático con Caddy y HSTS en el borde.
- Usuarios no root en contenedores (ya aplicado en los Dockerfiles).
- Rate limit distribuido en Redis si se escala a varias réplicas.
- Recolector de logs/métricas y alertas (por ejemplo Loki/Grafana o Sentry)
  conectado al stdout JSON y a `/v1/health/ready`.
- Backups automáticos verificados con alerta de fallo y prueba de restauración
  documentada.
- Rotación periódica de secretos y `npm audit`/Dependabot en CI (Dependabot ya
  configurado; auditoría incluida en el job `quality`).

# Despliegue en Render + Vercel

Arquitectura:

| Pieza | Plataforma |
| --- | --- |
| Web Next.js (`apps/web`) | Vercel |
| API NestJS (`apps/api`) | Render (Docker) |
| Servicio IA FastAPI (`apps/ai`) | Render (Docker) |
| Redis / cola BullMQ | Render Key Value |
| PostgreSQL | Render Postgres (Neon opcional) |

El worker de BullMQ corre dentro del proceso de la API, por eso no hay un servicio de worker aparte.
Si `REDIS_URL` falla o no existe, la API usa el modo inline.

## 1. Web en Vercel

1. Importa el repositorio en Vercel y elige la opción **WEB**.
2. Verifica que **Root Directory** sea `apps/web` y el framework **Next.js**.
3. En **Settings → Deployment Protection**, desactiva **Vercel Authentication** para que la URL de producción sea pública.
4. Copia la URL de producción (por ejemplo `https://hammock-productions-github-xxxx.vercel.app`).

Las variables de la web se agregan en el paso 3, después de crear la API en Render.

## 2. API, IA, Redis y Postgres en Render

1. En Render: **New > Blueprint**.
2. Conecta el repositorio `julianortizt/hammock-productions-github`, rama `main`.
3. Render lee `render.yaml` y crea:
   - `hammock-api` (Docker, `apps/api/Dockerfile`, health check `/v1/health`)
   - `hammock-ai` (Docker, `apps/ai/Dockerfile`, health check `/health`)
   - `hammock-redis` (Key Value)
   - `hammock-db` (PostgreSQL)
4. Al aplicar el blueprint, completa la variable `sync: false`:
   - `WEB_ORIGIN`: URL pública de producción de Vercel.
5. Los secretos `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` y `APP_ENCRYPTION_KEY` se generan automáticamente.
6. Si el nombre `hammock-api` ya está ocupado, Render pedirá otro; en ese caso la URL será distinta a `https://hammock-api.onrender.com`.
7. `DATABASE_URL` se conecta solo con `hammock-db`.

Después del despliegue verifica:

- `https://<api>.onrender.com/v1/health` responde `status: ok`.
- `https://<api>.onrender.com/docs` abre Swagger.
- `https://<ia>.onrender.com/health` responde el servicio de IA.

## 3. Migraciones y seed

La base de datos se crea vacía. Ejecuta las migraciones y el seed una vez desde tu equipo usando la URL **externa** de `hammock-db`:

1. En Render abre `hammock-db` → **Connect** → copia la **External Database URL**.
2. Guárdala en tu `.env` local como `RENDER_DATABASE_URL=...`.
3. Ejecuta:

```bash
export DATABASE_URL="$RENDER_DATABASE_URL"
export SEED_ADMIN_EMAIL='tu-correo@dominio.com'
export SEED_ADMIN_PASSWORD='una-clave-larga-y-unica'
npm run db:migrate
npm run db:seed
```

Usa `SEED_ADMIN_PASSWORD` para definir la clave del administrador desde el primer inicio de sesión.

## 4. Conectar la web con la API

En Vercel, proyecto **WEB** → **Settings → Environment Variables**, agrega para Production:

| Variable | Valor |
| --- | --- |
| `API_INTERNAL_URL` | `https://<api>.onrender.com` |
| `NEXT_PUBLIC_API_URL` | `https://<api>.onrender.com` |
| `NEXT_PUBLIC_SITE_URL` | `https://<proyecto>.vercel.app` |
| `NEXT_PUBLIC_CORPORATE_URL` | `https://<proyecto>.vercel.app` |

Haz redeploy de la web después de guardar las variables. Luego prueba el login en `https://<proyecto>.vercel.app/admin/login`.

## 5. Neon como alternativa a Render Postgres

Neon es opcional. Para usar Neon:

1. Crea el proyecto en Neon, región `us-west-2` (Oregon).
2. Copia la cadena **pooled** (el host contiene `-pooler`).
3. En `render.yaml`, cambia `DATABASE_URL` de `fromDatabase` a `sync: false`.
4. Al aplicar el blueprint pega la cadena pooled en `DATABASE_URL`.
5. Ejecuta las migraciones con la cadena **directa** (sin `-pooler`) de Neon, como en el paso 3.

## 6. Pendientes recomendados para producción

- **Base gratuita de Render:** el PostgreSQL gratuito expira a los 30 días. Para uso permanente pasa a un plan pago o migra a Neon.
- **Archivos:** `STORAGE_PROVIDER=local` usa almacenamiento temporal de Render y los archivos se pierden en cada despliegue. Configura `STORAGE_PROVIDER=s3` con `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY` (por ejemplo Cloudflare R2).
- **Correo:** define `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM` para enviar correos reales.
- **Plan gratuito de Render:** los servicios web se duermen tras 15 minutos sin tráfico y despiertan en ~1 minuto. Key Value gratuito tiene 25 MB y pierde datos al reiniciar. Para uso continuo pasa la API a un plan pago.
- **Redes sociales:** la publicación real necesita credenciales de cada plataforma; hoy el módulo crea borradores y programación.
- **Firma electrónica:** el módulo de contratos permite revisión y PDF, no firma válida ante terceros.

## 7. Comprobación local del blueprint

```bash
npm run typecheck -w @hammock/api
```

El archivo `render.yaml` debe estar en la raíz del repositorio.

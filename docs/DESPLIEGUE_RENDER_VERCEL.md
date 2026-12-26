# Despliegue en Render + Vercel + Neon

Arquitectura:

| Pieza | Plataforma |
| --- | --- |
| Web Next.js (`apps/web`) | Vercel |
| API NestJS (`apps/api`) | Render (Docker) |
| Servicio IA FastAPI (`apps/ai`) | Render (Docker) |
| Redis / cola BullMQ | Render Key Value |
| PostgreSQL | Neon |

El worker de BullMQ corre dentro del proceso de la API, por eso no hay un servicio de worker aparte.
Si `REDIS_URL` falla o no existe, la API usa el modo inline.

## 1. Base de datos en Neon

1. En Neon crea un proyecto en la región **us-west-2 (Oregon)** para que quede cerca de Render.
2. Copia la cadena de conexión **directa** (sin `-pooler`) y ejecuta las migraciones y el seed desde tu equipo:

```bash
export DATABASE_URL='postgresql://USUARIO:CLAVE@ep-xxxx.us-west-2.aws.neon.tech/neondb?sslmode=require'
export SEED_ADMIN_EMAIL='tu-correo@dominio.com'
export SEED_ADMIN_PASSWORD='una-clave-larga-y-unica'
npm run db:migrate
npm run db:seed
```

3. Guarda también la cadena **pooled** (el host contiene `-pooler`) para Render. Esa será `DATABASE_URL`.

## 2. API, IA y Redis en Render

1. En Render: **New > Blueprint**.
2. Conecta el repositorio `julianortizt/hammock-productions-github`, rama `main`.
3. Render lee `render.yaml` y crea:
   - `hammock-api` (Docker, `apps/api/Dockerfile`, health check `/v1/health`)
   - `hammock-ai` (Docker, `apps/ai/Dockerfile`, health check `/health`)
   - `hammock-redis` (Key Value)
4. Al aplicar el blueprint completa las variables `sync: false`:
   - `DATABASE_URL`: cadena **pooled** de Neon.
   - `WEB_ORIGIN`: URL de producción de Vercel (por ejemplo `https://hammock-productions.vercel.app`). Para varias URLs sepáralas con coma.
5. Los secretos `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` y `APP_ENCRYPTION_KEY` se generan automáticamente.
6. Si el nombre `hammock-api` ya está ocupado, Render pedirá otro; en ese caso la URL será distinta a `https://hammock-api.onrender.com`.

Después del despliegue verifica:

- `https://<api>.onrender.com/v1/health` responde `status: ok`.
- `https://<api>.onrender.com/docs` abre Swagger.
- `https://<ia>.onrender.com/health` responde el servicio de IA.

## 3. Web en Vercel

1. En Vercel importa el repositorio de GitHub.
2. Configura **Root Directory = `apps/web`** y Framework **Next.js**. Vercel detecta el monorepo con npm workspaces e instala desde la raíz.
3. Agrega estas variables de entorno para Production (y Preview si quieres):

| Variable | Valor |
| --- | --- |
| `API_INTERNAL_URL` | `https://<api>.onrender.com` |
| `NEXT_PUBLIC_API_URL` | `https://<api>.onrender.com` |
| `NEXT_PUBLIC_SITE_URL` | `https://<proyecto>.vercel.app` |
| `NEXT_PUBLIC_CORPORATE_URL` | `https://<proyecto>.vercel.app` |

4. Haz redeploy de la web después de guardar las variables.
5. Vuelve a Render y actualiza `WEB_ORIGIN` en `hammock-api` con la URL final de Vercel. La API se reiniciará sola.
6. Prueba el login con el usuario admin creado en el seed.

## 4. Pendientes recomendados para producción

- **Archivos:** `STORAGE_PROVIDER=local` usa almacenamiento temporal de Render y los archivos se pierden en cada despliegue. Configura `STORAGE_PROVIDER=s3` con `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY` (por ejemplo Cloudflare R2).
- **Correo:** define `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM` para enviar correos reales.
- **OAuth y firma electrónica:** siguen pendientes de credenciales externas.
- **Plan gratuito de Render:** los servicios web se duermen tras 15 minutos sin tráfico y despiertan en ~1 minuto. Key Value gratuito tiene 25 MB y pierde datos al reiniciar. Para uso continuo pasa la API a un plan pago.
- **Redes sociales:** la publicación real necesita credenciales de cada plataforma; hoy el módulo crea borradores y programación.
- **Firma electrónica:** el módulo de contratos permite revisión y PDF, no firma válida ante terceros.

## 5. Comprobación local del blueprint

```bash
npm run typecheck -w @hammock/api
```

El archivo `render.yaml` debe estar en la raíz del repositorio.

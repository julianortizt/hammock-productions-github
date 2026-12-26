#!/usr/bin/env node
/**
 * Smoke checks vivos contra el stack levantado:
 * - API: http://localhost:4001
 * - Web: http://localhost:3001
 * - IA:  http://localhost:8000 (opcional, se tolera si no está arriba)
 *
 * No simula servicios: valida respuestas y datos reales.
 */
const API = process.env.SMOKE_API_URL ?? 'http://localhost:4001';
const WEB = process.env.SMOKE_WEB_URL ?? 'http://localhost:3001';
const AI = process.env.SMOKE_AI_URL ?? 'http://localhost:8000';

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (err) {
    throw new Error(`${url} -> sin conexión: ${err instanceof Error ? err.message : String(err)}`);
  }
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }
  return { response, payload };
}

async function json(url, options = {}) {
  const { response, payload } = await request(url, options);
  if (!response.ok) {
    throw new Error(`${url} -> ${response.status}: ${JSON.stringify(payload)}`);
  }
  return payload;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log(`ok - ${message}`);
}

async function main() {
  // 1. Salud de la API y de la base de datos.
  const health = await json(`${API}/v1/health`);
  assert(health?.status === 'ok', 'API /v1/health responde ok');

  const ready = await json(`${API}/v1/health/ready`);
  assert(ready?.checks?.database === 'ok', 'API /v1/health/ready confirma database ok');

  // 2. Sitio público del artista (incluye catálogo / tienda).
  const site = await json(`${API}/v1/public/sites/valentina-rios`);
  assert(site?.artist?.slug === 'valentina-rios', 'el sitio público responde con el artista correcto');
  assert(Array.isArray(site?.store) && site.store.length > 0, 'el sitio público expone el catálogo activo');

  // 3. Catálogo público de podcasts (objeto { organization, podcasts: [] } o arreglo legado).
  const podcastsProbe = await request(`${API}/v1/public/podcasts`);
  if (podcastsProbe.response.status === 404) {
    console.warn('warn - /v1/public/podcasts aún no está desplegado en la API viva (404)');
  } else {
    assert(podcastsProbe.response.ok, `GET /v1/public/podcasts responde (${podcastsProbe.response.status})`);
    const podcastsPayload = podcastsProbe.payload;
    const podcastsList = Array.isArray(podcastsPayload)
      ? podcastsPayload
      : podcastsPayload && typeof podcastsPayload === 'object' && Array.isArray(podcastsPayload.podcasts)
        ? podcastsPayload.podcasts
        : null;
    assert(Array.isArray(podcastsList), 'GET /v1/public/podcasts devuelve un catálogo de podcasts válido');
  }

  // 4. Login de administración y detalle del sitio.
  const login = await json(`${API}/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.SMOKE_ADMIN_EMAIL ?? 'admin@hammock.local',
      password: process.env.SMOKE_ADMIN_PASSWORD ?? 'CambieEstaClave1!',
      orgSlug: process.env.SMOKE_ORG_SLUG ?? 'cumbre',
    }),
  });
  assert(login?.accessToken, 'login admin devuelve accessToken');

  const authHeaders = { Authorization: `Bearer ${login.accessToken}` };
  const websites = await json(`${API}/v1/websites`, { headers: authHeaders });
  assert(Array.isArray(websites) && websites.length > 0, 'API de sitios responde con datos');

  // 5. Web pública.
  const homeRes = await fetch(`${WEB}/`);
  assert(homeRes.ok, `web / responde (${homeRes.status})`);

  const podcastsRes = await fetch(`${WEB}/podcasts`);
  assert(podcastsRes.ok, `web /podcasts responde (${podcastsRes.status})`);

  const webRes = await fetch(`${WEB}/artistas/valentina-rios`);
  assert(webRes.ok, `web pública del artista responde (${webRes.status})`);

  // 6. Servicio IA (opcional si no está arriba).
  try {
    const ai = await json(`${AI}/health`);
    assert(ai?.ok === true || ai?.status === 'ok', 'servicio IA responde health');
    const capabilities = await json(`${AI}/v1/capabilities`);
    assert(
      Array.isArray(capabilities?.tasks) && capabilities.tasks.length === 8,
      'servicio IA expone las 8 tareas',
    );
  } catch (err) {
    console.warn('warn - servicio IA no disponible: ' + (err instanceof Error ? err.message : String(err)));
  }

  console.log('Smoke OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

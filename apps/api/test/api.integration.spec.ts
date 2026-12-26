import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import postgres from 'postgres';
import { computeStripeSignature } from '../src/public/stripe-webhook';

loadEnv({ path: resolve(__dirname, '../../../.env'), quiet: true });

function checkDatabase(): boolean {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  const script = [
    "const postgres = require('postgres');",
    'const sql = postgres(process.env.DATABASE_URL, { max: 1, connect_timeout: 2 });',
    "sql`select 1`.then(() => sql.end()).then(() => process.exit(0)).catch(() => process.exit(1));",
  ].join('');
  const result = spawnSync(process.execPath, ['-e', script], {
    env: { ...process.env, DATABASE_URL: url },
    timeout: 8000,
    stdio: 'ignore',
  });
  return result.status === 0;
}

function getFreePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (address && typeof address === 'object') {
        const port = address.port;
        server.close(() => resolvePort(port));
      } else {
        server.close(() => reject(new Error('No se pudo obtener un puerto libre')));
      }
    });
  });
}

jest.setTimeout(90000);

const dbAvailable = checkDatabase();
const describeDb = dbAvailable ? describe : describe.skip;

describeDb('API (integración HTTP real con PostgreSQL)', () => {
  let sql: ReturnType<typeof postgres>;
  let child: ChildProcess | null = null;
  let baseUrl = '';
  let logs = '';
  let token = '';
  let orderProductId = '';
  const runId = Date.now().toString(36);
  const createdOrderIds: string[] = [];
  const createdOrderNumbers: string[] = [];
  const createdPublicationIds: string[] = [];
  const productStockBefore = new Map<string, number | null>();

  async function stopServer() {
    if (!child) return;
    const proc = child;
    child = null;
    await new Promise<void>((resolveExit) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        resolveExit();
      };
      proc.once('exit', finish);
      proc.once('close', finish);
      try {
        proc.kill();
      } catch {
        finish();
      }
      setTimeout(() => {
        try {
          proc.kill('SIGKILL');
        } catch {
          // proceso ya terminado
        }
        finish();
      }, 5000);
    });
  }

  async function startServer(envOverrides: Record<string, string | undefined>) {
    const port = await getFreePort();
    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      API_PORT: String(port),
      SWAGGER_ENABLED: 'false',
    };
    for (const [key, value] of Object.entries(envOverrides)) {
      if (value === undefined) delete childEnv[key];
      else childEnv[key] = value;
    }
    logs = '';
    const proc = spawn(process.execPath, ['dist/main.js'], {
      cwd: resolve(__dirname, '..'),
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child = proc;
    proc.stdout?.on('data', (chunk) => {
      logs += chunk.toString();
    });
    proc.stderr?.on('data', (chunk) => {
      logs += chunk.toString();
    });
    baseUrl = `http://127.0.0.1:${port}`;

    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (proc.exitCode !== null) {
        throw new Error(`La API se detuvo antes de iniciar (código ${proc.exitCode}):\n${logs}`);
      }
      try {
        const response = await fetch(`${baseUrl}/v1/health`);
        if (response.ok) return;
      } catch {
        // aún iniciando
      }
      await new Promise((resolveWait) => setTimeout(resolveWait, 250));
    }
    throw new Error(`La API no respondió a tiempo:\n${logs}`);
  }

  async function api(path: string, init: RequestInit = {}) {
    const headers: Record<string, string> = {
      ...((init.headers as Record<string, string> | undefined) ?? {}),
    };
    if (
      init.body !== undefined &&
      !Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')
    ) {
      headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
    const text = await response.text();
    let body: any = undefined;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    return { status: response.status, body };
  }

  async function createPublicOrder(quantity = 1) {
    const rows = await sql`select stock from products where id = ${orderProductId} limit 1`;
    if (!productStockBefore.has(orderProductId)) {
      productStockBefore.set(orderProductId, rows[0]?.stock ?? null);
    }
    const response = await api('/v1/public/sites/valentina-rios/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: 'Prueba Integración',
        customerEmail: `prueba-${runId}@example.com`,
        country: 'CO',
        city: 'Bogotá',
        shipping: 0,
        items: [{ productId: orderProductId, quantity }],
      }),
    });
    expect(response.status).toBe(201);
    createdOrderIds.push(response.body.order.id);
    createdOrderNumbers.push(response.body.order.number);
    return response.body;
  }

  beforeAll(async () => {
    sql = postgres(process.env.DATABASE_URL!, { max: 2, onnotice: () => undefined });
    await startServer({
      STRIPE_SECRET_KEY: undefined,
      STRIPE_WEBHOOK_SECRET: undefined,
    });
    const site = await api('/v1/public/sites/valentina-rios?org=cumbre');
    expect(site.status).toBe(200);
    const available = (site.body.store as Array<{ id: string; stock: number | null }>).find(
      (product) => product.stock === null || product.stock > 0,
    );
    orderProductId = available?.id ?? '';
  });

  afterAll(async () => {
    try {
      if (sql) {
        for (const number of createdOrderNumbers) {
          await sql`delete from notifications where type = 'order_paid' and title like ${'%' + number + '%'}`;
        }
        for (const orderId of createdOrderIds) {
          await sql`delete from order_items where order_id = ${orderId}`;
          await sql`delete from orders where id = ${orderId}`;
        }
        for (const [productId, stock] of productStockBefore) {
          if (stock === null) {
            await sql`update products set stock = null where id = ${productId}`;
          } else {
            await sql`update products set stock = ${stock} where id = ${productId}`;
          }
        }
        await sql`delete from analytics_events where path like ${'%' + runId + '%'}`;
        for (const publicationId of createdPublicationIds) {
          await sql`delete from social_publication_targets where publication_id = ${publicationId}`;
          await sql`delete from social_publications where id = ${publicationId}`;
        }
        await sql.end();
      }
    } finally {
      await stopServer();
    }
  });

  it('POST /v1/auth/login autentica al admin de la organización', async () => {
    const response = await api('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@hammock.local',
        password: 'CambieEstaClave1!',
        orgSlug: 'cumbre',
      }),
    });
    expect(response.status).toBe(200);
    expect(response.body.mfaRequired).toBe(false);
    expect(typeof response.body.accessToken).toBe('string');
    expect(response.body.accessToken.length).toBeGreaterThan(20);
    expect(response.body.user.email).toBe('admin@hammock.local');
    token = response.body.accessToken;
  });

  it('GET /v1/health/ready informa la base de datos disponible', async () => {
    const response = await api('/v1/health/ready');
    expect(response.status).toBe(200);
    expect(response.body.checks.database).toBe('ok');
    expect(response.body.status).toBe('ready');
  });

  it('GET /v1/public/roster devuelve la organización y sus artistas activos', async () => {
    const response = await api('/v1/public/roster?org=cumbre');
    expect(response.status).toBe(200);
    expect(response.body.organization.slug).toBe('cumbre');
    expect(Array.isArray(response.body.artists)).toBe(true);
    expect(
      response.body.artists.some((artist: { slug: string }) => artist.slug === 'valentina-rios'),
    ).toBe(true);
  });

  it('GET /v1/public/sites/valentina-rios devuelve el sitio publicado con tienda y podcasts', async () => {
    const response = await api('/v1/public/sites/valentina-rios?org=cumbre');
    expect(response.status).toBe(200);
    expect(response.body.artist.slug).toBe('valentina-rios');
    expect(response.body.artist.stageName).toBe('Valentina Ríos');
    expect(response.body.organization.slug).toBe('cumbre');
    expect(Array.isArray(response.body.pages)).toBe(true);
    expect(response.body.pages.length).toBeGreaterThan(0);
    expect(Array.isArray(response.body.store)).toBe(true);
    expect(
      response.body.store.some((product: { sku: string }) => product.sku === 'valentina-playera'),
    ).toBe(true);
    expect(Array.isArray(response.body.podcasts)).toBe(true);
    expect(response.body.podcasts.length).toBeGreaterThan(0);
  });

  it('GET /v1/public/podcasts lista podcasts activos con artistName y episodios ordenados', async () => {
    const response = await api('/v1/public/podcasts?org=cumbre');
    expect(response.status).toBe(200);
    expect(response.body.organization.slug).toBe('cumbre');
    expect(Array.isArray(response.body.podcasts)).toBe(true);
    expect(response.body.podcasts.length).toBeGreaterThan(0);
    const valentina = response.body.podcasts.find(
      (podcast: { artistName: string }) => podcast.artistName === 'Valentina Ríos',
    );
    expect(valentina).toBeDefined();
    expect(valentina.status).toBe('active');
    expect(Array.isArray(valentina.episodes)).toBe(true);
    expect(valentina.episodes.length).toBeGreaterThan(0);
    const timestamps = valentina.episodes
      .map((episode: { publishedAt: string | null }) =>
        episode.publishedAt ? new Date(episode.publishedAt).getTime() : null,
      )
      .filter((value: number | null): value is number => value !== null);
    expect(timestamps).toEqual([...timestamps].sort((a: number, b: number) => a - b));
  });

  it('POST /v1/public/track guarda un evento anónimo e ignora /admin', async () => {
    const path = `/artistas/valentina-rios?e2e=${runId}`;
    const referrer = `https://example.com/${runId}`;
    const response = await api('/v1/public/track', {
      method: 'POST',
      headers: { 'User-Agent': 'jest-integration-agent' },
      body: JSON.stringify({ path, referrer, artistSlug: 'valentina-rios', orgSlug: 'cumbre' }),
    });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ tracked: true });

    const rows = await sql`
      select org_id, artist_id, path, referrer, visitor_hash
      from analytics_events where path = ${path}
    `;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.path).toBe(path);
    expect(rows[0]!.referrer).toBe(referrer);
    expect(rows[0]!.visitor_hash).toMatch(/^[0-9a-f]{64}$/);
    const artists = await sql`select id from artists where slug = 'valentina-rios' limit 1`;
    expect(rows[0]!.artist_id).toBe(artists[0]!.id);

    const ignored = await api('/v1/public/track', {
      method: 'POST',
      headers: { 'User-Agent': 'jest-integration-agent' },
      body: JSON.stringify({ path: `/admin/artistas?e2e=${runId}`, orgSlug: 'cumbre' }),
    });
    expect(ignored.status).toBe(200);
    expect(ignored.body).toEqual({ tracked: false, reason: 'ignored_path' });
    const ignoredRows = await sql`
      select count(*)::int as count from analytics_events
      where path = ${`/admin/artistas?e2e=${runId}`}
    `;
    expect(ignoredRows[0]!.count).toBe(0);
  });

  it('POST /v1/public/sites/valentina-rios/orders crea pedido pendiente sin Stripe', async () => {
    expect(orderProductId).toBeTruthy();
    const body = await createPublicOrder(1);
    expect(body.order.number).toMatch(/^WEB-/);
    expect(body.order.status).toBe('pending');
    expect(body.payment.provider).toBe('manual');
    expect(body.payment.status).toBe('pending');
    expect(body.payment.checkoutUrl).toBeUndefined();

    const rows = await sql`select status, payment_reference from orders where id = ${body.order.id}`;
    expect(rows[0]).toEqual({ status: 'pending', payment_reference: null });
  });

  it('rutas autenticadas de lectura responden con token admin', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const websites = await api('/v1/websites', { headers: auth });
    expect(websites.status).toBe(200);
    expect(Array.isArray(websites.body)).toBe(true);
    expect(websites.body.length).toBeGreaterThan(0);

    const products = await api('/v1/commerce/products', { headers: auth });
    expect(products.status).toBe(200);
    expect(Array.isArray(products.body)).toBe(true);
    expect(
      products.body.some((product: { sku: string }) => product.sku === 'valentina-playera'),
    ).toBe(true);
  });

  it('POST /v1/marketing/publications crea borrador y persiste las plataformas como targets', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const artistRows = await sql`select id from artists where slug = 'valentina-rios' limit 1`;
    const artistId = artistRows[0]!.id as string;
    const created = await api('/v1/marketing/publications', {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        artistId,
        title: `Publicación de prueba ${runId}`,
        baseText: 'Texto base para la publicación de prueba.',
        platforms: ['instagram', 'tiktok'],
      }),
    });
    expect(created.status).toBe(201);
    expect(created.body.id).toBeTruthy();
    expect(created.body.platforms.sort()).toEqual(['instagram', 'tiktok']);
    createdPublicationIds.push(created.body.id);

    const listed = await api('/v1/marketing/publications', { headers: auth });
    expect(listed.status).toBe(200);
    const row = (listed.body as Array<{ id: string; platforms: string[]; targets: Array<{ platform: string }> }>).find(
      (item) => item.id === created.body.id,
    );
    expect(row).toBeTruthy();
    expect(row!.platforms.sort()).toEqual(['instagram', 'tiktok']);
    expect(row!.targets).toHaveLength(2);
  });

  it('analítica web refleja estado implementado y overview con visitas reales', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const status = await api('/v1/analytics/web-status', { headers: auth });
    expect(status.status).toBe(200);
    expect(status.body.implemented).toBe(true);
    expect(status.body.pii).toBe(false);

    const overview = await api('/v1/analytics/overview', { headers: auth });
    expect(overview.status).toBe(200);
    expect(overview.body.web.periodDays).toBe(30);
    expect(overview.body.web.totalVisits).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(overview.body.web.daily)).toBe(true);
    expect(Array.isArray(overview.body.web.topPaths)).toBe(true);
    expect(
      overview.body.web.topPaths.some((row: { path: string }) =>
        row.path.includes(`/artistas/valentina-rios?e2e=${runId}`),
      ),
    ).toBe(true);
  });

  it('POST /v1/public/payments/stripe/webhook devuelve 503 si falta el secreto', async () => {
    const response = await api('/v1/public/payments/stripe/webhook', {
      method: 'POST',
      headers: { 'stripe-signature': 't=1,v1=abc' },
      body: '{}',
    });
    expect(response.status).toBe(503);
  });

  it('POST /v1/public/payments/stripe/webhook valida firma, marca pagado y es idempotente', async () => {
    expect(orderProductId).toBeTruthy();
    const created = await createPublicOrder(1);

    const secret = `whsec_test_${runId}`;
    await stopServer();
    await startServer({ STRIPE_SECRET_KEY: undefined, STRIPE_WEBHOOK_SECRET: secret });

    const event = {
      id: `evt_${runId}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_${runId}`,
          client_reference_id: created.order.number,
          payment_status: 'paid',
          payment_intent: `pi_${runId}`,
        },
      },
    };
    const rawBody = JSON.stringify(event);
    const timestamp = Math.floor(Date.now() / 1000);

    const invalid = await api('/v1/public/payments/stripe/webhook', {
      method: 'POST',
      headers: { 'stripe-signature': `t=${timestamp},v1=${'a'.repeat(64)}` },
      body: rawBody,
    });
    expect(invalid.status).toBe(400);

    const signature = computeStripeSignature(rawBody, timestamp, secret);
    const paid = await api('/v1/public/payments/stripe/webhook', {
      method: 'POST',
      headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` },
      body: rawBody,
    });
    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({
      received: true,
      processed: true,
      orderNumber: created.order.number,
      orderStatus: 'paid',
      paymentReference: `pi_${runId}`,
    });

    const orderRows = await sql`
      select status, payment_reference from orders where id = ${created.order.id}
    `;
    expect(orderRows[0]).toEqual({ status: 'paid', payment_reference: `pi_${runId}` });
    const notifications = await sql`
      select count(*)::int as count from notifications
      where type = 'order_paid' and title like ${'%' + created.order.number + '%'}
    `;
    expect(notifications[0]!.count).toBe(1);

    const replay = await api('/v1/public/payments/stripe/webhook', {
      method: 'POST',
      headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` },
      body: rawBody,
    });
    expect(replay.status).toBe(200);
    expect(replay.body).toMatchObject({
      received: true,
      processed: false,
      alreadyProcessed: true,
      orderNumber: created.order.number,
    });
    const notificationsAfter = await sql`
      select count(*)::int as count from notifications
      where type = 'order_paid' and title like ${'%' + created.order.number + '%'}
    `;
    expect(notificationsAfter[0]!.count).toBe(1);
  });
});

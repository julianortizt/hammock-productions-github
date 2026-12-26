import { test, expect } from '@playwright/test';

const LEGACY_TITLES = [
  'El futuro de la música latina',
  'Cómo construir una marca artística',
  'Del estudio al escenario',
];

const HONEST_EMPTY_PATTERN =
  /no hay (episodios|podcasts|contenido)|sin (episodios|podcasts)|próximamente|proximamente|aún no hay|todavía no hay|no existen episodios/i;

test.describe('/podcasts', () => {
  test('responde 200, sin títulos ficticios antiguos y sin pageerror', async ({ page }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const response = await page.goto('/podcasts', { waitUntil: 'domcontentloaded' });
    expect(response?.status(), '/podcasts debe responder 200').toBe(200);

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Esperar a que termine el estado de carga del cliente.
    await page
      .getByText('Cargando episodios...')
      .waitFor({ state: 'hidden', timeout: 15_000 })
      .catch(() => undefined);
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);

    // No debe caer al fallback local con títulos ficticios.
    for (const title of LEGACY_TITLES) {
      await expect(page.locator('body'), `no debe mostrar el título ficticio "${title}"`).not.toContainText(title);
    }

    // Debe mostrar episodios reales (artículos) o un estado vacío honesto.
    const articles = page.locator('article');
    const articleCount = await articles.count();
    const bodyText = await page.locator('body').innerText();

    if (articleCount > 0) {
      const firstArticleText = await articles.first().innerText();
      expect(firstArticleText.trim().length, 'el episodio mostrado debe tener contenido').toBeGreaterThan(0);
    } else {
      expect(
        HONEST_EMPTY_PATTERN.test(bodyText),
        `Sin episodios reales debe mostrarse un estado vacío honesto. Texto actual:\n${bodyText.slice(0, 600)}`,
      ).toBe(true);
    }

    expect(pageErrors, `pageerror en /podcasts: ${pageErrors.join(' | ')}`).toEqual([]);
    // No se exige cero errores de consola (la API puede devolver 502 y la UI manejarlo),
    // pero se deja constancia si los hay.
    if (consoleErrors.length > 0) {
      test.info().annotations.push({
        type: 'console-errors',
        description: consoleErrors.join(' | ').slice(0, 500),
      });
    }
  });

  test('la API /api/v1/podcasts responde JSON (200 o 502 manejado)', async ({ request }) => {
    const response = await request.get('/api/v1/podcasts', { headers: { Accept: 'application/json' } });
    const status = response.status();
    const contentType = response.headers()['content-type'] ?? '';

    expect(
      [200, 502],
      `/api/v1/podcasts respondió HTTP ${status}. Cuerpo: ${(await response.text()).slice(0, 300)}`,
    ).toContain(status);
    expect(contentType, `/api/v1/podcasts debe responder JSON (content-type: ${contentType})`).toContain(
      'application/json',
    );

    const body = await response.json();
    expect(body, 'la respuesta JSON no debe ser nula').not.toBeNull();

    if (status === 200) {
      const isList = Array.isArray(body);
      const hasItems =
        body && typeof body === 'object' && (Array.isArray(body.items) || Array.isArray(body.episodes) || Array.isArray(body.data));
      expect(isList || hasItems, 'respuesta 200 debe ser una lista o contener items/episodes/data').toBe(true);
    } else {
      // 502 manejado: debe incluir un mensaje de error legible.
      const message = typeof body === 'string' ? body : (body as { message?: unknown }).message;
      expect(String(message ?? '').length, 'el 502 debe incluir un mensaje manejado').toBeGreaterThan(0);
    }
  });
});

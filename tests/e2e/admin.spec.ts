import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = 'admin@hammock.local';
const ADMIN_PASSWORD = 'CambieEstaClave1!';
const ORG_SLUG = 'cumbre';

const CRITICAL_TEXT = [
  'Application error',
  'Unhandled Runtime Error',
  'Internal Server Error',
  'This page could not be found',
];

async function loginAsAdmin(page: Page) {
  await page.goto('/admin/login', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#orgSlug')).toBeVisible();
  await page.locator('#orgSlug').fill(ORG_SLUG);
  await page.locator('#email').fill(ADMIN_EMAIL);
  await page.locator('#password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /Entrar|Verificar código/ }).click();
}

test.describe('Panel de administración', () => {
  test('login real con credenciales seed entra al panel /admin', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await loginAsAdmin(page);
    await page.waitForURL(/\/admin(\/)?(\?.*)?$/, { timeout: 15_000 });

    await expect(page.getByText('Verificando sesión…')).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('aside').getByText('Hammock Productions · CRM')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Resumen operativo/i })).toBeVisible();
    // Debe mostrar el usuario autenticado, no volver al login.
    await expect(page).not.toHaveURL(/\/admin\/login/);
    await expect(page.locator('body')).not.toContainText('Application error');

    expect(pageErrors, `pageerror durante login: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('las secciones principales del panel responden sin error 500 ni pageerror', async ({ page }) => {
    test.setTimeout(180_000);
    await loginAsAdmin(page);
    await page.waitForURL(/\/admin(\/)?(\?.*)?$/, { timeout: 15_000 });
    await expect(page.getByText('Verificando sesión…')).toBeHidden({ timeout: 15_000 });

    const sections = [
      '/admin',
      '/admin/artistas',
      '/admin/sitios',
      '/admin/comercio',
      '/admin/podcast',
      '/admin/podcast/episodios',
      '/admin/talento',
      '/admin/marketing',
      '/admin/ia',
      '/admin/usuarios',
      '/admin/auditoria',
      '/admin/portal',
    ];

    const failures: string[] = [];

    for (const route of sections) {
      const pageErrors: string[] = [];
      const onPageError = (error: Error) => pageErrors.push(error.message);
      page.on('pageerror', onPageError);

      let status = 0;
      try {
        const response = await page.goto(route, { waitUntil: 'domcontentloaded', timeout: 20_000 });
        status = response?.status() ?? 0;
      } catch (error) {
        failures.push(`${route}: error de navegación: ${(error as Error).message}`);
        page.off('pageerror', onPageError);
        continue;
      }

      // Esperar a que termine la verificación de sesión del layout del panel.
      await page
        .getByText('Verificando sesión…')
        .waitFor({ state: 'hidden', timeout: 15_000 })
        .catch(() => undefined);
      await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);

      const url = page.url();
      if (status >= 400) {
        failures.push(`${route}: HTTP ${status}`);
      }
      if (status >= 500) {
        failures.push(`${route}: error 500 del servidor`);
      }
      if (/\/admin\/login/.test(url) && route !== '/admin/login') {
        failures.push(`${route}: redirigió a ${url} (sesión no reconocida)`);
      }

      const bodyText = await page.locator('body').innerText().catch(() => '');
      for (const text of CRITICAL_TEXT) {
        if (bodyText.includes(text)) {
          failures.push(`${route}: contiene "${text}"`);
        }
      }
      const hasErrorBoundary = await page
        .locator('[data-nextjs-error-overlay], nextjs-portal, #__next_error__')
        .count()
        .catch(() => 0);
      if (hasErrorBoundary > 0) {
        failures.push(`${route}: error boundary/overlay visible`);
      }
      if (pageErrors.length > 0) {
        failures.push(`${route}: pageerror -> ${pageErrors.join(' | ')}`);
      }

      page.off('pageerror', onPageError);
    }

    expect(failures, `Fallos en secciones del panel:\n${failures.join('\n')}`).toEqual([]);
  });
});

import { test, expect } from '@playwright/test';

const CORPORATE_PAGES = [
  '/nosotros',
  '/servicios',
  '/artistas',
  '/talento',
  '/contacto',
  '/contrataciones',
];

test.describe('Páginas públicas corporativas', () => {
  for (const route of CORPORATE_PAGES) {
    test(`${route} responde 200 con cabecera y pie corporativos`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));

      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), `${route} debe responder 200`).toBe(200);

      const header = page.locator('header').first();
      await expect(header).toBeVisible();
      await expect(header.locator('img[alt="Hammock Productions"]').first()).toBeVisible();
      await expect(header.getByText('Hammock').first()).toBeVisible();

      const footer = page.locator('footer').first();
      await expect(footer).toBeVisible();
      await expect(footer.getByText('Hammock Productions').first()).toBeVisible();
      await expect(footer.getByText('Panel interno')).toBeVisible();

      await expect(page.locator('h1').first()).toBeVisible();
      await expect(page.locator('body')).not.toContainText('Application error');
      expect(pageErrors, `pageerror en ${route}: ${pageErrors.join(' | ')}`).toEqual([]);
    });
  }
});

test.describe('Páginas de resultado de pedido', () => {
  test('/gracias?pedido=TEST-123 responde 200', async ({ page }) => {
    const response = await page.goto('/gracias?pedido=TEST-123', { waitUntil: 'domcontentloaded' });
    expect(
      response?.status(),
      `/gracias?pedido=TEST-123 respondió ${response?.status()} (pendiente de implementación si es 404)`,
    ).toBe(200);
    await expect(page.locator('header').first()).toBeVisible();
    await expect(page.locator('footer').first()).toBeVisible();
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('/carrito?cancelado=1 responde 200', async ({ page }) => {
    const response = await page.goto('/carrito?cancelado=1', { waitUntil: 'domcontentloaded' });
    expect(
      response?.status(),
      `/carrito?cancelado=1 respondió ${response?.status()} (pendiente de implementación si es 404)`,
    ).toBe(200);
    await expect(page.locator('header').first()).toBeVisible();
    await expect(page.locator('footer').first()).toBeVisible();
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText('Application error');
  });
});

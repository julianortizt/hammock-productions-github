import { test, expect } from '@playwright/test';

const ARTIST = 'valentina-rios';

test('el sitio corporativo muestra la cabecera corporativa', async ({ page }) => {
  await page.goto('http://localhost:3001/');
  await expect(page.locator('img[src="/images/hammocksd.jpg"]').first()).toBeVisible();
});

test('el espacio del cantante muestra el home con hero y biografía', async ({ page }) => {
  await page.goto(`http://localhost:3001/artistas/${ARTIST}`);
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.getByText('La voz')).toBeVisible();
});

test('la subpágina /musica del artista muestra el lanzamiento', async ({ page }) => {
  await page.goto(`http://localhost:3001/artistas/${ARTIST}/musica`);
  await expect(page.getByText('Canción de demostración')).toBeVisible();
});

test('la subpágina /tienda del artista muestra el producto', async ({ page }) => {
  await page.goto(`http://localhost:3001/artistas/${ARTIST}/tienda`);
  await expect(page.getByText('Camiseta demo').first()).toBeVisible();
});

test('la subpágina /contrataciones del artista muestra el bloque de contratación', async ({ page }) => {
  await page.goto(`http://localhost:3001/artistas/${ARTIST}/contrataciones`);
  await expect(page.getByText('Lleva la música a tu escenario.')).toBeVisible();
});

test('el subdominio del artista sirve la misma subpágina /musica', async ({ page }) => {
  await page.goto(`http://${ARTIST}.localhost:3001/musica`);
  await expect(page.getByText('Canción de demostración')).toBeVisible();
});

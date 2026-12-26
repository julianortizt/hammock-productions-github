import { headers } from 'next/headers';
import type { SiteData, SitePage, SiteSection } from './api';

/**
 * Subpáginas del espacio del cantante.
 *
 * Cada tipo de sección del sitio (music, events, gallery, contact) se publica
 * como su propia ruta, siguiendo el modelo de sitio de cantante con una ruta
 * por sección:
 * - music -> /musica
 * - events -> /fechas
 * - gallery -> /galeria
 * - contact -> /contrataciones
 * El home (inicio) conserva hero y bio.
 */
export const SUBPAGE_ROUTES: Record<string, string> = {
  music: 'musica',
  events: 'fechas',
  gallery: 'galeria',
  contact: 'contrataciones',
};

export function findHomePage(site: SiteData): SitePage | undefined {
  return site.pages.find((page) => page.isHome) ?? site.pages[0];
}

export function findSectionByType(site: SiteData, type: string): SiteSection | undefined {
  const home = findHomePage(site);
  return home?.sections.find((section) => section.type === type);
}

/** Ruta base del espacio del cantante en el host actual. */
export async function getArtistBase(slug: string): Promise<string> {
  const h = await headers();
  const host = h.get('host') ?? 'localhost:3001';
  const hostOnly = host.split(':')[0] ?? 'localhost';
  return hostOnly.endsWith('.localhost') ? '/' : `/artistas/${slug}`;
}

/** URL base del sitio corporativo, usada para enlaces externos. */
export async function getCorporateBase(): Promise<string> {
  if (process.env.NEXT_PUBLIC_CORPORATE_URL) {
    return process.env.NEXT_PUBLIC_CORPORATE_URL;
  }
  const h = await headers();
  const host = h.get('host') ?? 'localhost:3001';
  const hostOnly = host.split(':')[0] ?? 'localhost';
  if (hostOnly.endsWith('.localhost')) {
    const corpHost = hostOnly.split('.').slice(1).join('.');
    const port = host.includes(':') ? `:${host.split(':')[1]}` : '';
    return `http://${corpHost}${port}`;
  }
  return 'http://localhost:3001';
}

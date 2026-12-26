import { NextResponse, type NextRequest } from 'next/server';

const BASE_HOST = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost').hostname.toLowerCase();
const API_URL = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4001';

/**
 * Cada cantante puede operar en su propio host:
 * - `<slug>.localhost` en desarrollo (el navegador lo resuelve a loopback).
 * - Dominio verificado en `artist_domains` en producción.
 *
 * El rewrite sirve el sitio del artista sin exponer el prefijo corporativo.
 */
export async function proxy(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').split(':')[0]!.toLowerCase();
  const { pathname } = request.nextUrl;

  if (/^\/artistas\/[^/]+/.test(pathname)) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-hammock-artist-space', '1');
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (
    !host ||
    host === BASE_HOST ||
    host === 'localhost' ||
    host === '127.0.0.1'
  ) {
    return NextResponse.next();
  }

  let slug: string | null = null;

  if (host.endsWith('.localhost')) {
    slug = host.slice(0, -'.localhost'.length).split('.').pop() ?? null;
  } else if (host !== BASE_HOST) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const response = await fetch(
        `${API_URL}/v1/public/site-domain?host=${encodeURIComponent(host)}`,
        { next: { revalidate: 60 }, signal: controller.signal },
      ).finally(() => clearTimeout(timeout));;
      if (response.ok) {
        const payload = (await response.json()) as { matched?: boolean; artistSlug?: string };
        if (payload.matched && payload.artistSlug) slug = payload.artistSlug;
      }
    } catch {
      slug = null;
    }
  }

  if (!slug) return NextResponse.next();
  if (pathname.startsWith('/artistas/')) return NextResponse.next();

  // En el subdominio del artista, cualquier ruta se sirve bajo el sitio del artista:
  // /musica -> /artistas/<slug>/musica
  const target = pathname === '/' ? `/artistas/${slug}` : `/artistas/${slug}${pathname}`;
  return NextResponse.rewrite(new URL(target, request.url));
}

export const config = {
  matcher: ['/((?!_next|api|images|favicon.ico|robots.txt|sitemap.xml).*)'],
};

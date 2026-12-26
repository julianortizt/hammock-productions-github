'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Analítica web de primera parte: envía una vista por pathname visitado.
 * - Sin cookies propias ni identificadores personales.
 * - Ignora rutas internas (/admin) y de API (/api).
 * - Deduplica por pestaña/sesión con sessionStorage (tolerante a fallos).
 */
export function AnalyticsBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/api')) return;

    try {
      const key = `hammock:tracked:${pathname}`;
      if (window.sessionStorage.getItem(key) === '1') return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // sessionStorage puede no estar disponible (modo privado, políticas); seguimos sin deduplicar.
    }

    try {
      const body = JSON.stringify({ path: pathname, referrer: document.referrer || null });
      void fetch('/api/public/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
      }).catch(() => undefined);
    } catch {
      // La analítica nunca debe interrumpir la navegación.
    }
  }, [pathname]);

  return null;
}

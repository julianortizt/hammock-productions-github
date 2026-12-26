import { notFound } from 'next/navigation';
import { getSite } from '@/lib/api';
import { getArtistBase, getCorporateBase } from '@/lib/artist-site';
import { AnalyticsBeacon } from '@/components/analytics-beacon';

export const dynamic = 'force-dynamic';

function artistHref(base: string, route: string): string {
  if (base === '/') return `/${route}`;
  return `${base}/${route}`;
}

export default async function ArtistLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();

  const theme = (site.website.theme ?? {}) as Record<string, string>;
  const style = {
    '--theme-bg': theme.bg ?? '#0d0b0a',
    '--theme-surface': theme.surface ?? '#171310',
    '--theme-ink': theme.ink ?? '#f4ede3',
    '--theme-accent': theme.accent ?? '#c8552b',
    '--theme-muted': theme.muted ?? '#a79a8b',
    '--theme-display-font': theme.display ?? 'Iowan Old Style, Palatino Linotype, Palatino, Georgia, serif',
    '--theme-body-font': theme.body ?? 'Segoe UI, system-ui, -apple-system, Helvetica Neue, sans-serif',
  } as React.CSSProperties;

  const base = await getArtistBase(slug);
  const corporateBase = await getCorporateBase();

  return (
    <div className="artist-theme min-h-screen" style={style}>
      <AnalyticsBeacon />
      <div
        className="fixed top-0 z-50 flex w-full items-center justify-between gap-4 px-6 py-3 text-sm"
        style={{ background: 'var(--theme-bg)', borderBottom: '1px solid color-mix(in srgb, currentColor 15%, transparent)' }}
      >
        <span className="font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--theme-accent)' }}>
          {site.artist.stageName}
        </span>
        <nav className="flex gap-4">
          <a href={base} className="opacity-70">Inicio</a>
          <a href={artistHref(base, 'musica')} className="opacity-70">Música</a>
          <a href={artistHref(base, 'fechas')} className="opacity-70">Fechas</a>
          <a href={artistHref(base, 'tienda')} className="opacity-70">Tienda</a>
          <a href={artistHref(base, 'galeria')} className="opacity-70">Galería</a>
          <a href={artistHref(base, 'contrataciones')} className="opacity-70">Contrataciones</a>
        </nav>
        <a href={`${corporateBase}/contrataciones`} className="rounded-sm px-3 py-1" style={{ background: 'var(--theme-accent)', color: 'var(--theme-bg)' }}>
          Contratar
        </a>
      </div>
      <div
        className="fixed bottom-0 z-50 flex w-full items-center justify-center gap-3 px-4 py-3 text-xs"
        style={{ background: 'var(--theme-bg)', borderTop: '1px solid color-mix(in srgb, currentColor 15%, transparent)' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <a href={corporateBase} className="underline underline-offset-4">
          <img src="/images/hammocksd.jpg" alt="Hammock Productions" className="h-5 w-5 object-contain" />
        </a>
      </div>
      {site.demoMode ? (
        <div
          className="border-b px-4 py-2 text-center text-xs"
          style={{ borderColor: 'color-mix(in srgb, currentColor 20%, transparent)', opacity: 0.75 }}
        >
          Sitio de demostración. Artista y contenido ficticios; las cifras y fechas no representan actividad
          real.
        </div>
      ) : null}
      {children}
    </div>
  );
}

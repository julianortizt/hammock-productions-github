import Link from 'next/link';
import type { SiteData, SiteSection } from '@/lib/api';
import { getArtistBase, getCorporateBase } from '@/lib/artist-site';
import { FanForm } from '@/components/fan-form';
import { platformLabel } from '@/lib/platforms';

export function text(value: unknown, fallback: string | null | undefined = ''): string {
  if (typeof value === 'string') return value;
  if (value === null) return fallback ?? '';
  return fallback ?? '';
}

/** Subrutas de las anclas que hoy son secciones con su propia página. */
const SUBPAGE_ROUTES: Record<string, string> = {
  musica: 'musica',
  fechas: 'fechas',
  tienda: 'tienda',
  contacto: 'contrataciones',
};

const SECTION_TITLES: Record<string, string> = {
  booking: 'Contrataciones',
  custom: 'Información',
};

function artistPath(base: string, route: string): string {
  if (base === '/') return `/${route}`;
  return `${base}/${route}`;
}

export async function ArtistSection({ site, section }: { site: SiteData; section: SiteSection }) {
  const content = section.content as Record<string, unknown>;
  const theme = (site.website.theme ?? {}) as Record<string, string>;
  const [base, corporateBase] = await Promise.all([
    getArtistBase(site.artist.slug),
    getCorporateBase(),
  ]);

  function resolveCtaHref(href: string | undefined, fallback: string): string {
    if (!href) return fallback;
    if (href.startsWith('#')) {
      const anchor = href.slice(1);
      return artistPath(base, SUBPAGE_ROUTES[anchor] ?? anchor);
    }
    return href;
  }

  switch (section.type) {
    case 'hero':
      return (
        <section key={section.id} className="relative overflow-hidden">
          {text(content.imageUrl) ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={text(content.imageUrl)}
              alt={text(content.title, site.artist.stageName)}
              className="absolute inset-0 h-full w-full object-cover opacity-45"
            />
          ) : null}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, color-mix(in srgb, var(--site-bg) 55%, transparent), var(--site-bg) 92%)',
            }}
          />
          <div className="relative mx-auto flex min-h-[82vh] w-full max-w-6xl flex-col justify-end px-6 pb-16 pt-32">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.eyebrow, 'Música popular')}
            </p>
            <h1 className="mt-4 max-w-3xl text-6xl leading-none sm:text-8xl">{text(content.title, site.artist.stageName)}</h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed opacity-75 sm:text-lg">
              {text(content.subtitle, site.artist.shortBio)}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              {text(content.ctaLabel) ? (
                <a href={resolveCtaHref(text(content.ctaHref, '#musica'), '#musica')} className="btn btn-primary">
                  {text(content.ctaLabel)}
                </a>
              ) : null}
              <a href={`${corporateBase}/contrataciones`} className="btn btn-ghost">
                Contratar
              </a>
            </div>
          </div>
        </section>
      );
    case 'bio':
      return (
        <section key={section.id} className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-20 md:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Biografía')}
            </p>
            {site.artist.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={site.artist.imageUrl}
                alt={site.artist.stageName}
                className="mt-6 aspect-[4/5] w-full rounded-lg object-cover"
              />
            ) : null}
          </div>
          <div className="prose-editorial self-center text-base leading-relaxed opacity-80">
            <p>{text(content.body, site.artist.bio ?? site.artist.shortBio)}</p>
            <p className="mt-6 text-sm opacity-70">
              {site.artist.city ?? '—'}
              {site.artist.country ? `, ${site.artist.country}` : ''}
            </p>
            <div className="mt-6 flex flex-wrap gap-4 text-sm">
              {Object.entries(site.artist.social)
                .filter(([, url]) => Boolean(url))
                .map(([network, url]) => (
                  <a key={network} href={url!} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4">
                    {network}
                  </a>
                ))}
            </div>
          </div>
        </section>
      );
    case 'music': {
      const items = Array.isArray(content.items) ? (content.items as Array<Record<string, unknown>>) : [];
      return (
        <section key={section.id} id="musica" className="border-t py-20" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Música')}
            </p>
            {items.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">Aún no hay lanzamientos publicados.</p>
            ) : (
              <ul className="mt-8 divide-y" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
                {items.map((item, index) => (
                  <li key={`${text(item.title)}-${index}`} className="flex flex-wrap items-center justify-between gap-4 py-5">
                    <div>
                      <p className="text-2xl">{text(item.title, 'Sin título')}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.16em] opacity-50">
                        {text(item.year, '—')} {text(item.note) ? `· ${text(item.note)}` : ''}
                      </p>
                    </div>
                    {text(item.url) ? (
                      <a href={text(item.url)} target="_blank" rel="noreferrer noopener" className="btn btn-ghost px-4 py-2 text-xs">
                        Escuchar
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    }
    case 'events':
      return (
        <section key={section.id} id="fechas" className="border-t py-20" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Próximas fechas')}
            </p>
            {site.upcomingEvents.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">{text(content.emptyText, 'No hay fechas publicadas.')}</p>
            ) : (
              <ul className="mt-8 space-y-4">
                {site.upcomingEvents.map((event) => (
                  <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
                    <div>
                      <p className="text-xl">{event.title}</p>
                      <p className="text-sm opacity-60">
                        {event.city ?? '—'}
                        {event.country ? `, ${event.country}` : ''}
                      </p>
                    </div>
                    <time className="text-sm uppercase tracking-[0.12em] opacity-70">
                      {new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(event.startsAt))}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    case 'gallery': {
      const images = Array.isArray(content.images) ? (content.images as Array<Record<string, unknown>>) : [];
      if (images.length === 0) return null;
      return (
        <section key={section.id} className="border-t py-20" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Galería')}
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image, index) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={index}
                  src={text(image.url)}
                  alt={text(image.alt, 'Galería')}
                  className="aspect-square w-full rounded-lg object-cover"
                />
              ))}
            </div>
          </div>
        </section>
      );
    }
    case 'contact':
      return (
        <section key={section.id} id="contacto" className="border-t py-20" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 md:grid-cols-2">
            <div>
              <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
                {text(content.title, 'Contrataciones')}
              </p>
              <h2 className="mt-4 text-4xl">Lleva la música a tu escenario.</h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed opacity-70">
                Para solicitudes de contratación, completa el formulario. El equipo comercial responde con
                disponibilidad y cotización formal.
              </p>
              {text(content.email) ? (
                <p className="mt-5 text-sm opacity-70">
                  Correo: <a href={`mailto:${text(content.email)}`} className="underline">{text(content.email)}</a>
                </p>
              ) : null}
              <p className="mt-3 text-xs opacity-50">{text(content.note)}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/contrataciones" className="btn btn-primary">
                  Solicitar cotización
                </Link>
                <Link href="/talento" className="btn btn-ghost">
                  Enviar música
                </Link>
              </div>
            </div>
            <div className="rounded-xl p-7" style={{ background: 'var(--site-surface)' }}>
              <p className="text-lg" style={{ fontFamily: 'var(--font-display)' }}>
                Recibe novedades
              </p>
              <p className="mt-2 text-sm opacity-60">
                Suscripción con consentimiento explícito. Puedes darte de baja cuando quieras.
              </p>
              <div className="mt-5">
                <FanForm artistSlug={site.artist.slug} accent={theme.accent} />
              </div>
            </div>
          </div>
        </section>
      );
    case 'social': {
      const links = Array.isArray(content.links) ? (content.links as Array<Record<string, unknown>>) : [];
      const fallback: Array<Record<string, unknown>> = Object.entries(site.artist.social)
        .filter(([, url]) => Boolean(url))
        .map(([platform, url]) => ({ platform, url }));
      const list: Array<Record<string, unknown>> = links.filter((item) => text(item.url)).length > 0 ? links : fallback;
      return (
        <section key={section.id} id="redes" className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Seguir')}
            </p>
            {list.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">Aún no hay redes sociales publicadas.</p>
            ) : (
              <div className="mt-8 flex flex-wrap gap-3">
                {list.map((link, index) => (
                  <a
                    key={index}
                    href={text(link.url)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="btn btn-ghost"
                  >
                    {text(link.label) || platformLabel(text(link.platform))}
                  </a>
                ))}
              </div>
            )}
          </div>
        </section>
      );
    }
    case 'video':
      return (
        <section key={section.id} className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Video')}
            </p>
            {text(content.url) ? (
              <a href={text(content.url)} target="_blank" rel="noreferrer noopener" className="btn btn-ghost mt-6 inline-flex">
                Ver video
              </a>
            ) : (
              <p className="mt-6 text-sm opacity-60">Aún no hay video publicado.</p>
            )}
            {text(content.note) ? <p className="mt-4 text-sm opacity-60">{text(content.note)}</p> : null}
          </div>
        </section>
      );
    case 'news':
    case 'press': {
      const items = Array.isArray(content.items) ? (content.items as Array<Record<string, unknown>>) : [];
      return (
        <section key={section.id} className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, section.type === 'press' ? 'Prensa' : 'Noticias')}
            </p>
            {items.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">Sin contenido publicado.</p>
            ) : (
              <ul className="mt-8 space-y-5">
                {items.map((item, index) => (
                  <li key={index} className="border-b pb-5" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
                    <p className="text-xl">{text(item.title, 'Sin título')}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] opacity-55">
                      {[text(item.source), text(item.date)].filter(Boolean).join(' · ')}
                    </p>
                    {text(item.text) ? <p className="mt-2 text-sm opacity-75">{text(item.text)}</p> : null}
                    {text(item.url) ? (
                      <a href={text(item.url)} target="_blank" rel="noreferrer noopener" className="mt-2 inline-block text-sm underline">
                        Leer más
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    }
    case 'awards': {
      const items = Array.isArray(content.items) ? (content.items as Array<Record<string, unknown>>) : [];
      return (
        <section key={section.id} className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Premios')}
            </p>
            {items.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">Sin premios publicados.</p>
            ) : (
              <ul className="mt-8 grid gap-4 sm:grid-cols-2">
                {items.map((item, index) => (
                  <li key={index} className="rounded-lg p-4" style={{ background: 'var(--site-surface)' }}>
                    <p className="text-lg">{text(item.title, 'Premio')}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] opacity-55">
                      {[text(item.org), text(item.year)].filter(Boolean).join(' · ')}
                    </p>
                    {text(item.note) ? <p className="mt-2 text-sm opacity-70">{text(item.note)}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    }
    case 'testimonials': {
      const items = Array.isArray(content.items) ? (content.items as Array<Record<string, unknown>>) : [];
      return (
        <section key={section.id} className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Testimonios')}
            </p>
            {items.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">Sin testimonios publicados.</p>
            ) : (
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {items.map((item, index) => (
                  <blockquote key={index} className="rounded-lg p-5" style={{ background: 'var(--site-surface)' }}>
                    <p className="text-sm leading-relaxed opacity-80">“{text(item.text, 'Testimonio')}”</p>
                    <footer className="mt-3 text-xs uppercase tracking-[0.14em] opacity-55">
                      {[text(item.author), text(item.role)].filter(Boolean).join(' · ')}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </div>
        </section>
      );
    }
    case 'merch': {
      const items = Array.isArray(content.items) ? (content.items as Array<Record<string, unknown>>) : [];
      return (
        <section key={section.id} className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, 'Tienda')}
            </p>
            {items.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">Sin productos publicados.</p>
            ) : (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item, index) => (
                  <div key={index} className="rounded-lg p-4" style={{ background: 'var(--site-surface)' }}>
                    {text(item.imageUrl) ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={text(item.imageUrl)} alt={text(item.title, 'Producto')} className="mb-3 aspect-square w-full rounded object-cover" />
                    ) : null}
                    <p className="text-lg">{text(item.title, 'Producto')}</p>
                    {text(item.price) ? <p className="mt-1 text-sm opacity-70">{text(item.price)}</p> : null}
                    {text(item.note) ? <p className="mt-1 text-xs opacity-55">{text(item.note)}</p> : null}
                    {text(item.url) ? (
                      <a href={text(item.url)} target="_blank" rel="noreferrer noopener" className="btn btn-ghost mt-3 inline-flex px-3 py-1 text-xs">
                        Comprar
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      );
    }
    case 'booking':
    case 'custom':
    default:
      return (
        <section key={section.id} className="border-t py-16" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              {text(content.title, SECTION_TITLES[section.type] ?? section.type)}
            </p>
            {text(content.body) ? <p className="mt-4 whitespace-pre-wrap text-base leading-relaxed opacity-80">{text(content.body)}</p> : null}
            {text(content.note) ? <p className="mt-4 text-sm opacity-65">{text(content.note)}</p> : null}
            {text(content.email) ? (
              <p className="mt-3 text-sm opacity-70">
                Correo: <a href={`mailto:${text(content.email)}`} className="underline">{text(content.email)}</a>
              </p>
            ) : null}
          </div>
        </section>
      );
  }
}

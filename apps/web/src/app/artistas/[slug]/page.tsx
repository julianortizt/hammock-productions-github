import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSite } from '@/lib/api';
import { ArtistSection } from '@/components/artist-section';
import { findHomePage, SUBPAGE_ROUTES } from '@/lib/artist-site';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {

  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) return { title: 'Artista no encontrado' };
  return {

    title: site.artist.stageName,
    description: site.artist.shortBio ?? undefined,
    openGraph: {
      title: site.artist.stageName,
      description: site.artist.shortBio ?? undefined,
      images: site.artist.imageUrl ? [site.artist.imageUrl] : undefined,
    },
  };
}


export default async function ArtistSitePage({ params }: { params: Promise<{ slug: string }> }) {

  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();

  const home = findHomePage(site);
  // El home conserva hero y bio; cada otra sección vive en su propia subpágina.
  const sections = (home?.sections ?? []).filter((section) => !SUBPAGE_ROUTES[section.type]);

  return (
    <div>
      {sections.length === 0 ? (
        <div className="mx-auto max-w-3xl px-6 py-24">
          <p className="notice">
            Este sitio está publicado pero no tiene secciones visibles. Edítalo desde el panel interno.
          </p>
        </div>
      ) : null}
      {sections.map((section) => (
        <ArtistSection key={section.id} site={site} section={section} />
      ))}
      {site.podcasts && site.podcasts.length > 0 ? (
        <section
          className="border-t py-20"
          style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}
        >
          <div className="mx-auto w-full max-w-6xl px-6">
            <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
              Podcasts
            </p>
            {site.podcasts.map((podcast) => (
              <div key={podcast.id} className="mt-10">
                <h2 className="text-4xl">{podcast.title}</h2>
                {podcast.description ? <p className="mt-2 opacity-70">{podcast.description}</p> : null}
                {podcast.episodes.length > 0 ? (
                  <ul
                    className="mt-6 divide-y"
                    style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}
                  >
                    {podcast.episodes.map((episode) => (
                      <li key={episode.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                        <div>
                          <p>{episode.title}</p>
                          {episode.description ? <p className="text-sm opacity-60">{episode.description}</p> : null}
                        </div>
                        {episode.audioUrl ? (
                          <a
                            href={episode.audioUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="btn btn-ghost px-4 py-2 text-xs"
                          >
                            Escuchar
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

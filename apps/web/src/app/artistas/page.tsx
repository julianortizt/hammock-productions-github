import Link from 'next/link';
import { getRoster } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Artistas' };

export default async function ArtistsPage() {
  const roster = await getRoster();
  const total = roster?.artists.length ?? 0;

  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink text-bone">
        <img
          src="/images/artist-valentina-hero.jpg"
          alt="Artista de música popular en escena bajo luz cálida"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
        <div className="wrap relative py-24">
          <p className="eyebrow text-brass-light">
            Roster · {String(total).padStart(2, '0')} {total === 1 ? 'proyecto' : 'proyectos'}
          </p>
          <h1 className="mt-5 max-w-3xl text-5xl leading-[1.05] sm:text-6xl">
            Artistas que construyen una obra.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-bone/70">
            Cada proyecto tiene una identidad, un equipo y una estrategia propia. Explora los sitios
            publicados y consulta disponibilidad desde el formulario de contrataciones.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/contrataciones" className="btn btn-primary">
              Consultar disponibilidad
            </Link>
            <Link href="/talento" className="btn btn-ghost">
              Enviar postulación
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap py-16">
        {roster?.organization.demoMode ? (
          <p className="notice">
            <strong>Modo demostración.</strong> Los artistas mostrados son ficticios y se usan para validar la
            plataforma.
          </p>
        ) : null}

        {roster && roster.artists.length > 0 ? (
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {roster.artists.map((artist, index) => (
              <article
                key={artist.id}
                className="group overflow-hidden rounded-sm border border-ink/12 bg-bone"
              >
                <Link href={`/artistas/${artist.slug}`} className="block no-underline">
                  <div className="relative aspect-[16/10] overflow-hidden bg-bone-dim">
                    {artist.heroImageUrl ?? artist.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={artist.heroImageUrl ?? artist.imageUrl ?? ''}
                        alt={artist.stageName}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-ink/40">
                        Sin imagen publicada
                      </div>
                    )}
                    <span className="absolute left-0 top-0 bg-ink px-3 py-1.5 text-[0.65rem] font-semibold tracking-[0.2em] text-bone">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="p-7">
                    <p className="eyebrow text-brass">Música popular</p>
                    <h2 className="mt-2 text-3xl">{artist.stageName}</h2>
                    <p className="mt-2 text-sm text-ink/55">
                      {artist.city ?? '—'}
                      {artist.country ? `, ${artist.country}` : ''}
                    </p>
                    <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-ink/70">{artist.shortBio}</p>
                    <span className="mt-6 inline-flex items-center gap-2 border-t border-ink/10 pt-4 text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-brass">
                      Ver sitio del artista
                      <span aria-hidden>→</span>
                    </span>
                  </div>
                </Link>
              </article>
            ))}
            {total % 2 === 1 ? (
              <article className="flex flex-col justify-between rounded-sm border border-brass/35 bg-bone p-7">
                <div>
                  <p className="eyebrow text-brass">Convocatoria</p>
                  <h2 className="mt-3 text-3xl leading-snug">¿Tu proyecto debería estar aquí?</h2>
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink/65">
                    Evaluamos cada postulación con criterios publicados. Si hay afinidad, el siguiente paso es
                    una audición y una ruta de trabajo conjunta.
                  </p>
                </div>
                <Link href="/talento" className="btn btn-dark mt-8 self-start">
                  Ver convocatorias
                </Link>
              </article>
            ) : null}
          </div>
        ) : (
          <p className="notice mt-10">
            No hay artistas activos publicados. Si el roster está vacío, no se muestran perfiles de ejemplo.
          </p>
        )}
      </section>
    </div>
  );
}

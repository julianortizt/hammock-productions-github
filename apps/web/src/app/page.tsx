import Link from 'next/link';
import { getRoster, getTalentCalls } from '@/lib/api';

export const dynamic = 'force-dynamic';

const services = [
  { number: '01', title: 'Management de carrera', image: '/images/process-management.jpg', alt: 'Equipo de management revisando el plan de carrera de una artista', body: 'Diagnóstico artístico, plan de lanzamientos y calendario de decisiones. Un equipo asignado acompaña cada etapa del proyecto, no solo el estreno.' },
  { number: '02', title: 'Contrataciones y giras', image: '/images/process-booking.jpg', alt: 'Producción revisando el plan técnico de un concierto', body: 'Cotización, rider técnico, logística y contrato. Cada presentación se planifica con producción, presupuesto y respaldo documental.' },
  { number: '03', title: 'Marketing y audiencias', image: '/images/process-marketing.jpg', alt: 'Equipo creativo durante una sesión de contenido para una artista', body: 'Identidad visual, contenido y campañas. Medimos lo que se puede verificar y distinguimos siempre el alcance real de la estimación.' },
  { number: '04', title: 'Derechos y finanzas', image: '/images/process-rights.jpg', alt: 'Firma de contrato y notas de regalías sobre un escritorio', body: 'Registro de obras, contratos, comisiones y liquidaciones. Trazabilidad auditable para que la obra y el dinero tengan el mismo rigor.' },
];

const principles = [
  { label: 'Equipo asignado', value: 'Un responsable por proyecto' },
  { label: 'Decisiones documentadas', value: 'Contratos y evidencia' },
  { label: 'Métricas verificables', value: 'Sin promesas de viralidad' },
];

export default async function HomePage() {
  const [roster, calls] = await Promise.all([getRoster(), getTalentCalls()]);
  const featured = roster?.artists[0];
  const openCalls = calls.length;
  const heroImage = featured?.heroImageUrl ?? '/images/artist-valentina-hero.jpg';

  return (
    <div>
      <section className="relative isolate min-h-[90vh] overflow-hidden bg-ink text-bone grain">
        <img src={heroImage} alt={featured ? `${featured.stageName} en escena` : 'Artista en escena durante un concierto'} className="absolute inset-0 h-full w-full object-cover object-center opacity-55 scale-[1.02]" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/30" />
        <div className="absolute -right-24 top-24 h-72 w-72 rounded-full bg-brass/20 blur-3xl" />
        <div className="wrap relative flex min-h-[90vh] items-end py-20 sm:items-center sm:py-24">
          <div className="max-w-3xl">
            <p className="eyebrow section-kicker rise text-brass-light">Management · Booking · Derechos · Contenido</p>
            <h1 className="rise-2 mt-6 text-5xl leading-[0.98] sm:text-6xl lg:text-7xl">
              Talento real.
              <span className="block text-brass-light">Carreras con dirección.</span>
            </h1>
            <p className="rise-3 mt-7 max-w-xl text-base leading-relaxed text-bone/78 sm:text-lg">
              Representamos artistas con una operación profesional de management, contrataciones, comunicación y administración de derechos. Menos ruido, más carrera.
            </p>
            <div className="rise-3 mt-9 flex flex-wrap gap-3">
              <Link href="/artistas" className="btn btn-primary">Conocer artistas</Link>
              <Link href="/contrataciones" className="btn btn-ghost">Solicitar contratación</Link>
            </div>
            <dl className="rise-3 mt-14 grid max-w-xl grid-cols-3 gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md sm:gap-6">
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.16em] text-bone/55">Artistas</dt>
                <dd className="stat-value mt-1 font-display text-4xl">{roster?.artists.length ?? 0}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.16em] text-bone/55">Convocatorias</dt>
                <dd className="stat-value mt-1 font-display text-4xl">{openCalls}</dd>
              </div>
              <div>
                <dt className="text-[0.65rem] uppercase tracking-[0.16em] text-bone/55">Base</dt>
                <dd className="mt-2 font-display text-2xl text-bone sm:text-3xl">Bogotá</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="border-y border-ink/10 bg-bone-dim/70 py-4 text-ink/65">
        <div className="wrap flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.7rem] font-semibold uppercase tracking-[0.18em]">
          <span>Management</span><span className="text-brass">•</span><span>Booking</span><span className="text-brass">•</span><span>Prensa</span><span className="text-brass">•</span><span>Campañas</span><span className="text-brass">•</span><span>Derechos</span><span className="text-brass">•</span><span>Podcast</span><span className="text-brass">•</span><span>Desarrollo artístico</span>
        </div>
      </div>

      {roster?.organization.demoMode ? (
        <div className="wrap mt-8">
          <p className="notice"><strong>Modo demostración.</strong> El artista, las solicitudes y las cifras mostradas son ficticios y existen para validar la plataforma. No representan actividad comercial real.</p>
        </div>
      ) : null}

      <section className="wrap py-24">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="eyebrow section-kicker text-brass">La agencia</p>
            <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Estructura de industria, trato de taller.</h2>
          </div>
          <div className="max-w-xl space-y-5 text-base leading-relaxed text-ink/75">
            <p>Hammock Productions nació para cerrar la brecha entre el talento y una operación profesional. Cada artista cuenta con un equipo de management, una ruta comercial clara y acceso a herramientas de derechos, finanzas y comunicación.</p>
            <p>No prometemos viralidad. Diseñamos sistemas de trabajo: lanzamientos con calendario, contratos revisados, presupuestos con seguimiento y métricas que distinguen lo medido de lo estimado.</p>
          </div>
        </div>
        <dl className="mt-14 grid gap-4 sm:grid-cols-3">
          {principles.map((item) => (
            <div key={item.label} className="surface card-lift rounded-2xl p-7">
              <dt className="eyebrow text-brass">{item.label}</dt>
              <dd className="mt-3 text-lg leading-snug text-ink/85">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="procesos" className="border-y border-ink/10 bg-gradient-to-b from-bone-dim/70 to-bone py-24">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-2xl">
              <p className="eyebrow section-kicker text-brass">Cómo trabajamos</p>
              <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Del primer diagnóstico al cierre de cada ciclo.</h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink/65">Cuatro frentes que operan juntos. Cada uno deja registro, responsable y siguiente paso.</p>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {services.map((service) => (
              <article key={service.title} className="group surface card-lift overflow-hidden rounded-2xl">
                <div className="aspect-[16/10] overflow-hidden bg-bone-dim">
                  <img src={service.image} alt={service.alt} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />
                </div>
                <div className="flex gap-5 p-7">
                  <span className="mt-1 font-display text-sm tracking-[0.2em] text-brass">{service.number}</span>
                  <div>
                    <h3 className="text-2xl leading-snug">{service.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-ink/68">{service.body}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow section-kicker text-brass">Roster</p>
              <h2 className="mt-3 text-4xl sm:text-5xl">Artistas representados</h2>
            </div>
            <Link href="/artistas" className="btn btn-ghost">Ver roster completo</Link>
          </div>

          {roster && roster.artists.length > 0 ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {roster.artists.map((artist) => (
                <Link key={artist.id} href={`/artistas/${artist.slug}`} className="group glow-ring relative overflow-hidden rounded-2xl bg-ink text-bone no-underline shadow-[0_18px_50px_rgba(10,20,18,0.18)]">
                  <div className="aspect-[4/5] overflow-hidden">
                    {artist.imageUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={artist.imageUrl} alt={artist.stageName} className="h-full w-full object-cover transition duration-700 group-hover:scale-105 group-hover:brightness-105" />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-ink-soft text-sm opacity-50">Sin imagen</div>
                    )}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/75 to-transparent p-6 pt-20">
                    <p className="eyebrow text-brass-light">Música popular</p>
                    <h3 className="mt-2 text-3xl">{artist.stageName}</h3>
                    <p className="mt-1 text-sm text-bone/70">{artist.city ?? '-'}{artist.country ? `, ${artist.country}` : ''}</p>
                    <span className="mt-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-brass-light">Ver perfil <span aria-hidden>→</span></span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="notice mt-8">No hay artistas publicados en este momento. El roster se alimenta desde el panel interno; no se muestran perfiles de ejemplo sin autorización.</p>
          )}
        </div>
      </section>

      <section className="wrap grid gap-6 pb-24 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl bg-ink p-10 text-bone grain">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brass/20 blur-2xl" />
          <p className="eyebrow text-brass-light">Talento</p>
          <h2 className="mt-4 max-w-md text-4xl leading-tight">¿Cantas o compones? Escuchamos.</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-bone/72">Abrimos convocatorias por género y región. Cada postulación se evalúa con criterios publicados y queda registrada con trazabilidad.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/talento" className="btn btn-primary">Ver convocatorias</Link>
            <Link href="/contacto" className="btn btn-ghost">Escribir al equipo</Link>
          </div>
        </div>
        <div className="surface glow-ring rounded-3xl p-10">
          <p className="eyebrow text-brass">Contrataciones</p>
          <h2 className="mt-4 max-w-md text-4xl leading-tight">Lleva un show a tu ciudad.</h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink/72">Completa la solicitud con fecha, ciudad, aforo y presupuesto estimado. El equipo comercial revisa disponibilidad y responde con una cotización formal. No se confirma ningún evento sin contrato.</p>
          <div className="mt-8">
            <Link href="/contrataciones" className="btn btn-dark">Solicitar cotización</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

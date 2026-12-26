import { getTalentCalls, formatDate, countryName } from '@/lib/api';
import { ApplicationForm } from '@/components/application-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Talento' };

export default async function TalentPage() {
  const calls = await getTalentCalls();
  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink text-bone">
        <img
          src="/images/process-marketing.jpg"
          alt="Sesión de contenido con una artista en estudio"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/45" />
        <div className="wrap relative grid gap-10 py-24 lg:grid-cols-[1fr_0.8fr]">
          <div>
            <p className="eyebrow text-brass-light">Talento</p>
            <h1 className="mt-5 text-5xl leading-[1.05] sm:text-6xl">Tu voz merece una estructura.</h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-bone/70">
              Buscamos artistas con identidad, disciplina y una obra que quieran desarrollar. Cada postulación
              se evalúa con criterios publicados y queda registrada. No cobramos por postularse.
            </p>
          </div>
          <div className="rounded-sm border border-white/15 bg-ink/60 p-6 text-sm backdrop-blur-sm">
            <p className="eyebrow opacity-60">Cómo funciona</p>
            <ol className="mt-4 space-y-3 opacity-80">
              <li>1. Envías tu perfil y material.</li>
              <li>2. El equipo evalúa con una rúbrica de 12 criterios.</li>
              <li>3. Si hay afinidad, se agenda una audición.</li>
              <li>4. La decisión y el feedback quedan registrados.</li>
            </ol>
            <p className="mt-5 text-xs opacity-50">
              La plataforma no garantiza contratación ni representación. Todo proceso es discrecional y
              documentado.
            </p>
          </div>
        </div>
      </section>

      <section className="wrap grid gap-12 py-16 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="eyebrow text-brass">Convocatorias abiertas</p>
          {calls.length === 0 ? (
            <p className="notice mt-5">
              No hay convocatorias abiertas en este momento. Puedes enviar tu perfil y quedará registrado para
              el próximo proceso.
            </p>
          ) : (
            <div className="mt-5 space-y-5">
              {calls.map((call) => (
                <article key={call.id} className="rounded-sm border border-ink/12 bg-bone p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="text-2xl">{call.title}</h2>
                    <span className="rounded-full bg-brass/10 px-3 py-1 text-xs font-semibold text-brass">
                      Abierta
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink/70">{call.description}</p>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] opacity-50">Ubicación</dt>
                      <dd>
                        {call.city ?? '—'}
                        {call.country ? `, ${countryName(call.country)}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] opacity-50">Cierre</dt>
                      <dd>{formatDate(call.closesAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] opacity-50">Cupos</dt>
                      <dd>{call.slots ?? 'No especificado'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-[0.12em] opacity-50">Requisitos</dt>
                      <dd>{call.requirements ?? 'Ver bases de la convocatoria.'}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}

          <div className="mt-10 rounded-sm border-l-[3px] border-brass bg-bone-dim/60 p-6 text-sm">
            <h2 className="text-xl">Criterios de evaluación</h2>
            <p className="mt-2 text-ink/70">
              Calidad vocal, afinación, interpretación, personalidad artística, originalidad, presencia
              escénica, identidad musical, comunicación, potencial comercial, diferenciación, capacidad de
              desarrollo y preparación profesional. La rúbrica es configurable por convocatoria.
            </p>
          </div>
        </div>

        <div className="rounded-sm border border-ink/12 bg-bone p-6 sm:p-8">
          <p className="eyebrow text-brass">Formulario</p>
          <h2 className="mt-3 text-3xl">Enviar postulación</h2>
          <p className="mt-2 text-sm text-ink/60">
            Completa el formulario. Los campos con * son obligatorios. Tu información no se comparte con
            terceros.
          </p>
          <div className="mt-6">
            <ApplicationForm calls={calls} />
          </div>
        </div>
      </section>
    </div>
  );
}

import { getRoster } from '@/lib/api';
import { BookingForm } from '@/components/booking-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Contrataciones' };

export default async function BookingsPage() {
  const roster = await getRoster();
  const artists = roster?.artists ?? [];
  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink text-bone">
        <img
          src="/images/process-booking.jpg"
          alt="Producción revisando el plan técnico de un concierto"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/88 to-ink/35" />
        <div className="wrap relative py-24">
          <p className="eyebrow text-brass-light">Contrataciones</p>
          <h1 className="mt-5 max-w-3xl text-5xl leading-[1.05] sm:text-6xl">
            Un show bien producido empieza aquí.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-bone/70">
            Cuéntanos sobre tu evento. Revisamos disponibilidad, technical rider y condiciones comerciales antes
            de emitir una cotización formal. Ninguna fecha se considera confirmada hasta firmar el contrato.
          </p>
          <dl className="mt-12 grid max-w-2xl gap-px border-t border-white/15 pt-6 text-sm sm:grid-cols-3">
            <div className="pr-4">
              <dt className="text-[0.62rem] uppercase tracking-[0.16em] opacity-50">Respuesta</dt>
              <dd className="mt-1">Radicado inmediato</dd>
            </div>
            <div className="pr-4">
              <dt className="text-[0.62rem] uppercase tracking-[0.16em] opacity-50">Cotización</dt>
              <dd className="mt-1">Formal y detallada</dd>
            </div>
            <div>
              <dt className="text-[0.62rem] uppercase tracking-[0.16em] opacity-50">Confirmación</dt>
              <dd className="mt-1">Solo con contrato</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="wrap grid gap-12 py-16 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-8">
          <div>
            <p className="eyebrow text-brass">Proceso</p>
            <ol className="mt-5 space-y-5 text-sm">
              {[
                ['Solicitud', 'Recibes un número de radicado y confirmación de recepción.'],
                ['Evaluación', 'Verificamos agenda, distancia, aforo y requerimientos técnicos.'],
                ['Cotización', 'Emitimos una cotización con honorarios, impuestos y condiciones.'],
                ['Contrato', 'Revisión legal, firma y depósito para confirmar la fecha.'],
                ['Ejecución', 'Logística, track técnico y seguimiento del evento.'],
              ].map(([title, body], index) => (
                <li key={title} className="flex gap-4 border-b border-ink/10 pb-5 last:border-0 last:pb-0">
                  <span className="display text-2xl leading-none text-brass/70">0{index + 1}</span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 leading-relaxed text-ink/65">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-sm border border-ink/10 bg-bone-dim/60 p-6 text-sm">
            <h2 className="text-xl">Información que agiliza la respuesta</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-ink/70">
              <li>Fecha, ciudad y venue confirmados o candidatos.</li>
              <li>Aforo estimado y tipo de público.</li>
              <li>Presupuesto aproximado y moneda.</li>
              <li>Requerimientos técnicos y de hospitalidad.</li>
            </ul>
          </div>
          <p className="text-xs text-ink/55">
            Los datos de contacto se registran en el CRM interno para dar seguimiento a la solicitud. No se
            comparten con terceros ni se usan para otros fines.
          </p>
        </div>
        <div className="rounded-sm border border-ink/12 bg-bone p-6 sm:p-8">
          <p className="eyebrow text-brass">Formulario</p>
          <h2 className="mt-3 text-3xl">Solicitud de cotización</h2>
          <p className="mt-2 text-sm text-ink/60">Los campos con * son obligatorios.</p>
          <div className="mt-6">
            <BookingForm artists={artists} />
          </div>
        </div>
      </section>
    </div>
  );
}

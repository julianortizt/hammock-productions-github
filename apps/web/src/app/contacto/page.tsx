import { ContactForm } from '@/components/contact-form';

export const metadata = { title: 'Contacto' };

export default function ContactPage() {
  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink text-bone">
        <img
          src="/images/process-management.jpg"
          alt="Equipo de management revisando el plan de carrera de una artista"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/88 to-ink/40" />
        <div className="wrap relative py-20">
          <p className="eyebrow text-brass-light">Contacto</p>
          <h1 className="mt-5 max-w-2xl text-5xl leading-[1.05] sm:text-6xl">Hablemos de tu proyecto.</h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-bone/70">
            Ya sea que representes una marca, un festival, un medio o tengas una propuesta artística, queremos
            escucharte. Respondemos mensajes registrados en un plazo razonable.
          </p>
        </div>
      </section>

      <div className="wrap grid gap-14 py-16 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="eyebrow text-brass">Canales</p>
          <div className="mt-6 divide-y divide-ink/12 border-y border-ink/12">
            <div className="py-5">
              <p className="eyebrow text-ink/45">Correo</p>
              <p className="mt-2 text-lg">
                <a href="mailto:contacto@example.invalid" className="underline decoration-brass/60 underline-offset-4">
                  contacto@example.invalid
                </a>
              </p>
              <p className="mt-2 text-xs text-ink/45">
                Dirección de demostración. Sin SMTP no se envían correos reales.
              </p>
            </div>
            <div className="py-5">
              <p className="eyebrow text-ink/45">Oficinas</p>
              <p className="mt-2 text-lg">Bogotá · Medellín · Ciudad de México</p>
            </div>
            <div className="py-5">
              <p className="eyebrow text-ink/45">Prensa</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                Solicita material y entrevistas indicando medio y fecha de publicación.
              </p>
            </div>
            <div className="py-5">
              <p className="eyebrow text-ink/45">Ruta rápida</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                Para eventos usa el formulario de contrataciones; para propuestas musicales, la convocatoria de
                talento.
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-sm border border-ink/12 bg-bone p-6 sm:p-8">
          <p className="eyebrow text-brass">Escríbenos</p>
          <h2 className="mt-3 text-3xl">Cuéntanos qué necesitas</h2>
          <p className="mt-2 text-sm text-ink/60">
            Tu mensaje se registra en el sistema interno con acuse de recibo.
          </p>
          <div className="mt-6">
            <ContactForm />
          </div>
        </div>
      </div>
    </div>
  );
}

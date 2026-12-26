import Link from 'next/link';

export const metadata = {
  title: 'Servicios',
  description:
    'Management, contrataciones, producción, marketing, distribución y administración de derechos para artistas musicales.',
};

const services = [
  {
    number: '01',
    title: 'Management y carrera',
    image: '/images/process-management.jpg',
    alt: 'Equipo de management revisando el plan de carrera de una artista',
    body: 'Diagnóstico artístico, objetivos trimestrales, plan de lanzamientos y calendario de decisiones. Un responsable por proyecto y un expediente de desarrollo actualizado.',
    items: ['Diagnóstico y posicionamiento', 'Plan de carrera y lanzamientos', 'Equipo y presupuesto asignado'],
  },
  {
    number: '02',
    title: 'Contrataciones y giras',
    image: '/images/process-booking.jpg',
    alt: 'Producción revisando el plan técnico de un concierto',
    body: 'Cotización, rider técnico, logística y contrato. Cada presentación se planifica con producción, presupuesto y respaldo documental, evitando conflictos de agenda.',
    items: ['Solicitudes y cotizaciones', 'Agenda y logística', 'Contratos y anticipos'],
  },
  {
    number: '03',
    title: 'Marketing y audiencias',
    image: '/images/process-marketing.jpg',
    alt: 'Equipo creativo durante una sesión de contenido para una artista',
    body: 'Identidad visual, contenido y campañas. Construimos comunidad propia —correo y datos consentidos— para no depender solo del alcance de las plataformas.',
    items: ['Campañas y calendario editorial', 'Contenido y prensa', 'Comunidad y boletines'],
  },
  {
    number: '04',
    title: 'Derechos y finanzas',
    image: '/images/process-rights.jpg',
    alt: 'Firma de contrato y notas de regalías sobre un escritorio',
    body: 'Registro de obras, matriz de derechos, contratos, comisiones y liquidaciones. Trazabilidad auditable para que la obra y el dinero tengan el mismo rigor.',
    items: ['Matriz de derechos y licencias', 'Regalías y liquidaciones', 'Presupuestos y facturación'],
  },
];

const extra = [
  {
    title: 'Producción musical',
    body: 'Planificación de grabación, créditos, máster y entrega de materiales con códigos ISRC y UPC cuando correspondan.',
  },
  {
    title: 'Distribución',
    body: 'Coordinación con distribuidores autorizados y control del estado de cada lanzamiento por plataforma.',
  },
  {
    title: 'Investigación de mercados',
    body: 'Demanda, competencia y oportunidades por ciudad, con distinción explícita entre dato observado, estimación y recomendación.',
  },
];

export default function ServicesPage() {
  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink text-bone">
        <img
          src="/images/process-management.jpg"
          alt="Equipo de agencia musical trabajando en el plan de un artista"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/40" />
        <div className="wrap relative py-24">
          <p className="eyebrow text-brass-light">Servicios</p>
          <h1 className="mt-5 max-w-3xl text-5xl leading-[1.05] sm:text-6xl">
            Cuatro frentes que operan juntos.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-bone/70">
            La representación no es una suma de favores: es una operación con responsables, presupuesto y
            evidencia. Estos son los servicios que la agencia ejecuta y documenta.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/contrataciones" className="btn btn-primary">
              Solicitar cotización
            </Link>
            <Link href="/talento" className="btn btn-ghost">
              Ver convocatorias
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap py-20">
        <div className="grid gap-10">
          {services.map((service, index) => (
            <article
              key={service.title}
              className={`grid gap-8 border-t border-ink/12 pt-10 lg:grid-cols-[0.45fr_1fr] ${
                index === services.length - 1 ? 'border-b pb-10' : ''
              }`}
            >
              <div className="overflow-hidden rounded-sm bg-bone-dim">
                <img
                  src={service.image}
                  alt={service.alt}
                  className="aspect-[16/11] h-full w-full object-cover"
                />
              </div>
              <div className="grid gap-6 sm:grid-cols-[1fr_0.8fr]">
                <div>
                  <div className="flex items-baseline gap-4">
                    <span className="display text-sm tracking-[0.2em] text-brass">{service.number}</span>
                    <h2 className="text-3xl leading-snug">{service.title}</h2>
                  </div>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink/70">{service.body}</p>
                </div>
                <ul className="space-y-2 self-center text-sm text-ink/70">
                  {service.items.map((item) => (
                    <li key={item} className="flex gap-3 border-b border-ink/10 pb-2 last:border-0">
                      <span aria-hidden className="text-brass">—</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-ink/10 bg-bone-dim/50 py-20">
        <div className="wrap">
          <p className="eyebrow text-brass">Capacidades transversales</p>
          <div className="mt-8 grid gap-px overflow-hidden rounded-sm border border-ink/10 bg-ink/10 md:grid-cols-3">
            {extra.map((item) => (
              <div key={item.title} className="bg-bone p-7">
                <h3 className="text-2xl">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink/70">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

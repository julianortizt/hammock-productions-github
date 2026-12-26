import Link from 'next/link';

export const metadata = {
  title: 'La agencia',
  description:
    'Hammock Productions: representación, desarrollo y management de artistas de música popular con estructura empresarial.',
};

const principles = [
  {
    label: 'Autoridad',
    body: 'Decisiones documentadas, contratos revisados y responsables asignados. La representación se ejerce con criterio, no con promesas.',
  },
  {
    label: 'Confianza',
    body: 'Separamos lo medido de lo estimado. Cada cifra conserva su fuente y cada acuerdo su registro.',
  },
  {
    label: 'Experiencia',
    body: 'Un equipo de management, booking, comunicación y derechos que acompaña el ciclo completo de una carrera.',
  },
  {
    label: 'Modernidad',
    body: 'Herramientas propias para operar audiencias, campañas y finanzas sin depender de una sola plataforma.',
  },
];

export default function AboutPage() {
  return (
    <div>
      <section className="relative isolate overflow-hidden bg-ink text-bone">
        <img
          src="/images/process-rights.jpg"
          alt="Firma de contrato y documentación musical sobre un escritorio"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/40" />
        <div className="wrap relative py-24">
          <p className="eyebrow text-brass-light">La agencia</p>
          <h1 className="mt-5 max-w-3xl text-5xl leading-[1.05] sm:text-6xl">
            Una empresa musical, no una vitrina de artistas.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-bone/70">
            Hammock Productions nació para cerrar la brecha entre el talento y una operación profesional. Cada artista es una
            unidad comercial con marca, equipo y presencia digital propias, administrada por una organización
            central.
          </p>
        </div>
      </section>

      <section className="wrap grid gap-14 py-24 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="eyebrow text-brass">Quiénes somos</p>
          <h2 className="mt-4 text-4xl leading-tight sm:text-5xl">Estructura de industria, trato de taller.</h2>
        </div>
        <div className="prose-editorial max-w-xl text-base text-ink/75">
          <p>
            Representamos artistas de música popular y acompañamos su desarrollo con management, contrataciones,
            comunicación y administración de derechos. Nuestro punto de partida es un cantante y una estructura
            comercial preparada para incorporar nuevos géneros y mercados sin reconstruirse.
          </p>
          <p>
            No prometemos viralidad. Diseñamos sistemas de trabajo: lanzamientos con calendario, contratos
            revisados, presupuestos con seguimiento y métricas que distinguen lo observado de lo estimado.
          </p>
        </div>
      </section>

      <section className="border-y border-ink/10 bg-bone-dim/50 py-24">
        <div className="wrap grid gap-12 lg:grid-cols-2">
          <article>
            <p className="eyebrow text-brass">Misión</p>
            <h2 className="mt-4 text-4xl leading-tight">Profesionalizar carreras sin despojarlas de su identidad.</h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-ink/70">
              Dar a cada artista la estructura de una empresa: equipo asignado, ruta comercial, contratos claros
              y herramientas para decidir con información. La obra conserva su autoría; la agencia administra lo
              que el contrato define, ni más ni menos.
            </p>
          </article>
          <article>
            <p className="eyebrow text-brass">Visión</p>
            <h2 className="mt-4 text-4xl leading-tight">Un catálogo diverso con operación verificable.</h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-ink/70">
              Ser una empresa de representación y desarrollo capaz de operar varios artistas, géneros y territorios
              desde un solo centro, con audiencia propia, datos comerciales y procesos auditables. Crecer sin
              depender de una única red social.
            </p>
          </article>
        </div>
      </section>

      <section className="wrap py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="eyebrow text-brass">Principios</p>
            <h2 className="mt-4 text-4xl sm:text-5xl">Lo que sostiene cada decisión.</h2>
          </div>
          <Link href="/contacto" className="btn btn-ghost">
            Hablar con el equipo
          </Link>
        </div>
        <dl className="mt-14 grid gap-px overflow-hidden rounded-sm border border-ink/10 bg-ink/10 sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((item) => (
            <div key={item.label} className="bg-bone p-7">
              <dt className="eyebrow text-brass">{item.label}</dt>
              <dd className="mt-3 text-sm leading-relaxed text-ink/70">{item.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

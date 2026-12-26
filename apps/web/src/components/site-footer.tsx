import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-bone">
      <div className="absolute inset-0 bg-[radial-gradient(600px_260px_at_80%_0%,rgba(184,137,63,0.18),transparent_60%)]" />
      <div className="wrap relative grid gap-10 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/hammocksd.jpg" alt="Hammock Productions" className="h-11 w-11 rounded-full object-cover ring-2 ring-white/10" />
            <div>
              <p className="font-display text-2xl leading-none">Hammock</p>
              <p className="mt-1 text-[0.62rem] uppercase tracking-[0.28em] text-bone/45">Productions</p>
            </div>
          </div>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-bone/68">
            Representación, desarrollo y management de artistas. Construimos carreras sostenibles con rigor comercial, estrategia y respeto por la obra.
          </p>
        </div>
        <div>
          <p className="eyebrow text-brass-light/80">Compañía</p>
          <ul className="mt-4 space-y-2.5 text-sm text-bone/75">
            <li><Link href="/nosotros" className="transition hover:text-brass-light">La agencia</Link></li>
            <li><Link href="/servicios" className="transition hover:text-brass-light">Servicios</Link></li>
            <li><Link href="/artistas" className="transition hover:text-brass-light">Artistas</Link></li>
            <li><Link href="/podcasts" className="transition hover:text-brass-light">Podcast</Link></li>
            <li><Link href="/talento" className="transition hover:text-brass-light">Convocatorias</Link></li>
            <li><Link href="/contacto" className="transition hover:text-brass-light">Contacto</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow text-brass-light/80">Servicios</p>
          <ul className="mt-4 space-y-2.5 text-sm text-bone/75">
            <li>Management y carrera</li>
            <li>Contrataciones y giras</li>
            <li>Marketing y contenido</li>
            <li>Derechos y regalías</li>
            <li>Podcast y medios</li>
          </ul>
        </div>
        <div>
          <p className="eyebrow text-brass-light/80">Acceso</p>
          <ul className="mt-4 space-y-2.5 text-sm text-bone/75">
            <li><Link href="/admin" className="transition hover:text-brass-light">Panel interno</Link></li>
            <li><Link href="/admin/portal" className="transition hover:text-brass-light">Portal de artista</Link></li>
            <li className="pt-2 text-bone/55">Bogotá · Medellín · Ciudad de México</li>
            <li><a href="mailto:contacto@example.invalid" className="transition hover:text-brass-light">contacto@example.invalid</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap relative flex flex-col gap-2 py-5 text-xs text-bone/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Hammock Productions. Plataforma en operación controlada.</p>
          <p>Datos marcados DEMO son ficticios y no representan actividad real.</p>
        </div>
      </div>
    </footer>
  );
}

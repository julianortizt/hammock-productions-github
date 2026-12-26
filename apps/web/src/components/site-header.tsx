import Link from 'next/link';

const links = [
  { href: '/nosotros', label: 'Agencia' },
  { href: '/servicios', label: 'Servicios' },
  { href: '/artistas', label: 'Artistas' },
  { href: '/podcasts', label: 'Podcast' },
  { href: '/talento', label: 'Talento' },
  { href: '/contrataciones', label: 'Contrataciones' },
  { href: '/contacto', label: 'Contacto' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink/90 text-bone backdrop-blur-xl">
      <div className="h-[3px] bg-gradient-to-r from-brass via-brass-light to-moss" />
      <div className="wrap flex h-[72px] items-center justify-between gap-6">
        <Link href="/" className="group flex items-center gap-3 no-underline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/hammocksd.jpg" alt="Hammock Productions" className="h-10 w-10 rounded-full object-cover ring-2 ring-white/10 transition group-hover:ring-brass/60" />
          <span className="hidden sm:block">
            <span className="block font-display text-lg leading-none tracking-tight">Hammock</span>
            <span className="mt-1 block text-[0.62rem] uppercase tracking-[0.28em] text-bone/55">Productions</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 xl:flex" aria-label="Navegación principal">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="text-[0.74rem] uppercase tracking-[0.14em] text-bone/75 transition hover:text-brass-light">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/admin" className="btn btn-ghost hidden px-4 py-2 text-[0.68rem] sm:inline-flex">
            Panel
          </Link>
          <Link href="/contrataciones" className="btn btn-primary px-5 py-2.5 text-[0.68rem]">
            Contratar artista
          </Link>
        </div>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-white/10 px-4 py-3 xl:hidden">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="text-[0.68rem] uppercase tracking-[0.12em] text-bone/75">
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

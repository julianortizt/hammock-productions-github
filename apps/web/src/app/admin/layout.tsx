'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-api';

const nav = [
  { href: '/admin', label: 'Resumen' },
  { href: '/admin/portal', label: 'Portal artista' },
  { href: '/admin/artistas', label: 'Artistas' },
  { href: '/admin/sitios', label: 'Sitios web' },
  { href: '/admin/musica', label: 'Música y derechos' },
  { href: '/admin/podcast', label: 'Podcasts' },
  { href: '/admin/podcast/episodios', label: 'Episodios de podcasts' },
  { href: '/admin/talento', label: 'Talento' },
  { href: '/admin/contrataciones', label: 'Contrataciones' },
  { href: '/admin/contratos', label: 'Contratos' },
  { href: '/admin/crm', label: 'CRM' },
  { href: '/admin/marketing', label: 'Marketing' },
  { href: '/admin/comercio', label: 'Comercio' },
  { href: '/admin/finanzas', label: 'Finanzas' },
  { href: '/admin/mercado', label: 'Mercado' },
  { href: '/admin/usuarios', label: 'Usuarios y roles' },
  { href: '/admin/seguridad', label: 'Seguridad' },
  { href: '/admin/integraciones', label: 'Integraciones' },
  { href: '/admin/ia', label: 'Asistente IA' },
  { href: '/admin/auditoria', label: 'Auditoría' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<{ fullName?: string; email?: string; roles?: string[] } | null>(null);

  useEffect(() => {
    if (pathname === '/admin/login') {
      setChecking(false);
      return;
    }
    adminFetch<{ fullName?: string; email?: string; roles?: string[] }>('auth/me')
      .then(setUser)
      .catch(() => router.replace('/admin/login'))
      .finally(() => setChecking(false));
  }, [pathname, router]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.replace('/admin/login');
  }

  if (pathname === '/admin/login') return <>{children}</>;

  if (checking) {
    return <div className="wrap py-20 text-sm text-ink/60">Verificando sesión…</div>;
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(900px_260px_at_10%_0%,rgba(184,137,63,0.10),transparent_60%),linear-gradient(180deg,#f3eee5_0%,#f8f5ef_100%)]">
      <div className="h-[3px] bg-brass" />
      <div className="wrap grid gap-8 py-10 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl bg-ink p-5 text-bone shadow-[0_18px_50px_rgba(10,20,18,0.22)]">
            <p className="eyebrow text-brass-light">Hammock Productions · CRM</p>
            <p className="mt-3 text-sm font-semibold">{user?.fullName ?? 'Usuario'}</p>
            <p className="mt-1 text-xs opacity-55">{user?.email ?? ''}</p>
            <p className="mt-2 text-[0.65rem] uppercase tracking-[0.15em] opacity-50">
              {user?.roles?.join(', ') ?? '—'}
            </p>
            <button type="button" onClick={logout} className="btn btn-ghost mt-5 w-full py-2 text-xs">
              Cerrar sesión
            </button>
          </div>
          <nav className="mt-4 flex flex-wrap gap-2 lg:flex-col" aria-label="Navegación del panel">
            {nav.map((item) => {
              const active =
                item.href === '/admin'
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              // Avoid highlighting a parent when a more specific nav item matches.
              const hasMoreSpecificMatch =
                active &&
                nav.some(
                  (other) =>
                    other.href !== item.href &&
                    other.href.startsWith(item.href) &&
                    (pathname === other.href || pathname.startsWith(`${other.href}/`)),
                );
              const isActive = active && !hasMoreSpecificMatch;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-4 py-2.5 text-sm no-underline transition ${
                    isActive ? 'bg-ink text-bone shadow-sm' : 'bg-white/70 text-ink hover:bg-white shadow-sm border border-ink/5'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <p className="mt-5 text-[0.7rem] leading-relaxed text-ink/50">
            Todas las acciones quedan registradas en la bitácora de auditoría. Los permisos se validan en el
            servidor.
          </p>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}


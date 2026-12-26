'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminFetch, asArray } from '@/lib/admin-api';

interface Overview {
  generatedAt: string;
  artists: { total: number; active: number };
  talent: { total: number; byStatus: Array<{ status: string; count: number }> };
  bookings: { total: number; byStatus: Array<{ status: string; count: number }> };
  contracts: { total: number };
  marketing: { publicationsByStatus: Array<{ status: string; count: number }>; campaignsByStatus: Array<{ status: string; count: number }> };
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [finance, setFinance] = useState<{ totals: Array<{ currency: string; income: number; expense: number; net: number }>; invoices: { total: number; outstanding: number; overdue: number } } | null>(null);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; createdAt: string }>>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    void Promise.all([
      adminFetch<Overview>('analytics/overview'),
      adminFetch<{ totals: Array<{ currency: string; income: number; expense: number; net: number }>; invoices: { total: number; outstanding: number; overdue: number } }>('finance/dashboard'),
      adminFetch<unknown>('notifications?unread=true'),
    ])
      .then(([o, f, n]) => {
        setOverview(o);
        setFinance(f);
        setNotifications(asArray(n));
      })
      .catch((err) => setError((err as Error).message));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <div className='flex flex-wrap items-end justify-between gap-4'><div><p className='eyebrow section-kicker text-brass'>Centro de control</p><h1 className="mt-3 text-4xl sm:text-5xl">Resumen operativo</h1></div><div className='rounded-2xl border border-brass/20 bg-brass/10 px-4 py-3 text-sm text-ink/75'>Operación, talento, contenido y finanzas en un solo panel.</div></div>
        <p className="mt-2 text-sm text-ink/65">
          Cifras calculadas sobre registros reales de la plataforma. No se muestran estimaciones ni datos de
          APIs externas.
        </p>
      </div>
      {error ? <p className="notice notice-error">{error}</p> : null}
      {!overview ? <p className="text-sm text-ink/55">Cargando indicadores…</p> : null}

      {overview ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Artistas activos', value: `${overview.artists.active}/${overview.artists.total}`, href: '/admin/artistas' },
              { label: 'Candidaturas', value: overview.talent.total, href: '/admin/talento' },
              { label: 'Contrataciones', value: overview.bookings.total, href: '/admin/contrataciones' },
              { label: 'Contratos', value: overview.contracts.total, href: '/admin/contratos' },
            ].map((card) => (
              <Link key={card.label} href={card.href} className="surface card-lift rounded-2xl p-5 no-underline">
                <p className="text-xs uppercase tracking-[0.12em] text-ink/50">{card.label}</p>
                <p className="display mt-3 text-4xl">{card.value}</p>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="surface rounded-2xl p-6">
              <h2 className="text-2xl">Talento por etapa</h2>
              <div className="mt-5 space-y-3">
                {overview.talent.byStatus.length === 0 ? (
                  <p className="text-sm text-ink/55">Sin candidaturas registradas.</p>
                ) : (
                  overview.talent.byStatus.map((row) => (
                    <div key={row.status} className="flex items-center justify-between text-sm">
                      <span className="capitalize">{row.status.replace(/_/g, ' ')}</span>
                      <span className="font-semibold">{row.count}</span>
                    </div>
                  ))
                )}
              </div>
              <Link href="/admin/talento" className="btn btn-ghost mt-6 px-4 py-2 text-xs">
                Revisar candidaturas
              </Link>
            </section>

            <section className="surface rounded-2xl p-6">
              <h2 className="text-2xl">Finanzas</h2>
              {finance ? (
                <>
                  <div className="mt-5 space-y-3 text-sm">
                    {finance.totals.length === 0 ? (
                      <p className="text-ink/55">Sin movimientos registrados.</p>
                    ) : (
                      finance.totals.map((row) => (
                        <div key={row.currency} className="flex items-center justify-between">
                          <span>{row.currency}</span>
                          <span>
                            Ingresos {row.income.toLocaleString('es-CO')} · Egresos{' '}
                            {row.expense.toLocaleString('es-CO')} · Neto {row.net.toLocaleString('es-CO')}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  <p className="mt-4 text-xs text-ink/55">
                    Facturas: {finance.invoices.total} · Pendiente: {finance.invoices.outstanding.toLocaleString('es-CO')}{' '}
                    · Vencidas: {finance.invoices.overdue}. Los totales no mezclan monedas.
                  </p>
                </>
              ) : (
                <p className="mt-4 text-sm text-ink/55">Cargando…</p>
              )}
              <Link href="/admin/finanzas" className="btn btn-ghost mt-6 px-4 py-2 text-xs">
                Abrir finanzas
              </Link>
            </section>
          </div>

          <section className="surface rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl">Notificaciones sin leer</h2>
              <button
                type="button"
                className="btn btn-ghost px-3 py-1 text-xs"
                onClick={async () => {
                  await adminFetch('notifications/read-all', { method: 'POST' });
                  setNotifications([]);
                }}
              >
                Marcar todas como leídas
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="mt-4 text-sm text-ink/55">No hay notificaciones pendientes.</p>
            ) : (
              <ul className="mt-4 divide-y divide-ink/10 text-sm">
                {notifications.slice(0, 10).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                    <span>{item.title}</span>
                    <div className="flex items-center gap-3">
                      <time className="text-xs text-ink/50">{new Date(item.createdAt).toLocaleString('es-CO')}</time>
                      <button
                        type="button"
                        className="text-xs text-brass underline"
                        onClick={async () => {
                          await adminFetch(`notifications/${item.id}/read`, { method: 'POST' });
                          setNotifications((prev) => prev.filter((n) => n.id !== item.id));
                        }}
                      >
                        Marcar leída
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-xs text-ink/50">
            Generado: {new Date(overview.generatedAt).toLocaleString('es-CO')}. Fuente: tablas operativas de la
            plataforma.
          </p>
        </>
      ) : null}
    </div>
  );
}


'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-api';

type Integration = {
  provider: string;
  name: string;
  category: string;
  requiredFields: string[];
  oauth: boolean;
  implemented: 'ready' | 'requires_credentials' | 'not_implemented';
  note: string;
  status: string;
  envConfigured: boolean;
  hasStoredCredentials: boolean;
  connectedAt: string | null;
  lastError: string | null;
};

const statusLabel: Record<string, string> = {
  not_configured: 'Sin configurar',
  active: 'Activa',
  revoked: 'Revocada',
  error: 'Con error',
};

export default function AdminIntegrationsPage() {
  const [rows, setRows] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await adminFetch<Integration[]>('integrations'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(provider: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const credentials = Object.fromEntries(
        Object.entries(values)
          .filter(([key]) => key.startsWith(`${provider}.`))
          .map(([key, value]) => [key.slice(provider.length + 1), value]),
      );
      const result = await adminFetch<{ note?: string }>(`integrations/${provider}/credentials`, {
        method: 'POST',
        body: JSON.stringify({ credentials }),
      });
      setNotice(result.note ?? 'Credenciales guardadas.');
      setValues((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([key]) => !key.startsWith(`${provider}.`))),
      );
      setOpen(null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function test(provider: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await adminFetch<{ message?: string }>(`integrations/${provider}/test`, { method: 'POST' });
      setNotice(result.message ?? 'Prueba ejecutada.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect(provider: string) {
    if (!window.confirm(`¿Revocar credenciales de ${provider}?`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminFetch(`integrations/${provider}`, { method: 'DELETE' });
      setNotice('Integración revocada y credenciales eliminadas.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl">Integraciones</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink/65">
          Estado real de cada proveedor. Guardar credenciales no marca la conexión como activa: la plataforma no
          simula sincronizaciones ni publicaciones que el proveedor no haya autorizado.
        </p>
      </div>

      {error ? <p className="notice notice-error">{error}</p> : null}
      {notice ? <p className="notice notice-ok">{notice}</p> : null}
      {loading ? <p className="text-sm text-ink/55">Consultando proveedores…</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map((row) => (
          <article key={row.provider} className="rounded-sm border border-ink/12 bg-bone p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl">{row.name}</h2>
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-ink/50">
                  {row.category} · {row.provider}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  row.status === 'active'
                    ? 'bg-emerald-100 text-emerald-800'
                    : row.status === 'revoked'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-bone-dim text-ink/70'
                }`}
              >
                {statusLabel[row.status] ?? row.status}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink/65">{row.note}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="uppercase tracking-[0.12em] text-ink/45">Credenciales</dt>
                <dd className="mt-1">{row.hasStoredCredentials ? 'Cifradas y guardadas' : 'No guardadas'}</dd>
              </div>
              <div>
                <dt className="uppercase tracking-[0.12em] text-ink/45">Entorno</dt>
                <dd className="mt-1">
                  {row.envConfigured ? 'Variables presentes' : 'Variables ausentes'}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap gap-2">
              {row.requiredFields.length > 0 && row.provider !== 'smtp' && row.provider !== 's3' ? (
                <button
                  type="button"
                  className="btn btn-ghost px-3 py-1 text-xs"
                  onClick={() => setOpen(open === row.provider ? null : row.provider)}
                >
                  {open === row.provider ? 'Cerrar' : 'Configurar credenciales'}
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn-ghost px-3 py-1 text-xs"
                disabled={busy || !row.hasStoredCredentials}
                onClick={() => void test(row.provider)}
              >
                Probar conexión
              </button>
              {row.hasStoredCredentials ? (
                <button
                  type="button"
                  className="btn btn-ghost px-3 py-1 text-xs"
                  disabled={busy}
                  onClick={() => void disconnect(row.provider)}
                >
                  Revocar
                </button>
              ) : null}
            </div>

            {open === row.provider ? (
              <form
                className="mt-4 space-y-3 border-t border-ink/10 pt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save(row.provider);
                }}
              >
                {row.requiredFields.map((field) => (
                  <div className="field" key={field}>
                    <label htmlFor={`${row.provider}-${field}`}>{field}</label>
                    <input
                      id={`${row.provider}-${field}`}
                      type={field.toLowerCase().includes('secret') || field.toLowerCase().includes('key') || field === 'password' ? 'password' : 'text'}
                      value={values[`${row.provider}.${field}`] ?? ''}
                      onChange={(event) =>
                        setValues((prev) => ({ ...prev, [`${row.provider}.${field}`]: event.target.value }))
                      }
                      required
                      autoComplete="off"
                    />
                  </div>
                ))}
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Guardando…' : 'Guardar cifrado'}
                </button>
              </form>
            ) : null}
          </article>
        ))}
      </div>

      <p className="text-xs text-ink/50">
        Las credenciales se cifran con AES-256-GCM en el servidor. Este entorno no almacena tokens en texto plano.
      </p>
    </div>
  );
}

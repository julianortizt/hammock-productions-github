'use client';

import { useEffect, useState } from 'react';
import { adminFetch, asArray } from '@/lib/admin-api';

interface SessionRow {
  id: string;
  createdAt: string;
  lastUsedAt?: string | null;
  expiresAt: string;
  ip?: string | null;
  userAgent?: string | null;
}

interface MfaSetup {
  secret: string;
  otpauthUri: string;
  note?: string;
}

export default function AdminSecurityPage() {
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    try {
      const [me, list] = await Promise.all([
        adminFetch<{ user?: { mfaEnabled?: boolean }; mfaEnabled?: boolean }>('portal/me'),
        adminFetch<unknown>('auth/sessions'),
      ]);
      setMfaEnabled(Boolean(me.user?.mfaEnabled ?? me.mfaEnabled));
      setSessions(asArray<SessionRow>(list));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function startSetup() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await adminFetch<MfaSetup>('auth/mfa/setup', { method: 'POST' });
      setSetup(result);
      setNotice('Escanea el código con tu aplicación TOTP y confirma con el código de 6 dígitos.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function enableMfa(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminFetch('auth/mfa/enable', { method: 'POST', body: JSON.stringify({ code }) });
      setNotice('MFA activado. En el próximo inicio de sesión se solicitará el código.');
      setSetup(null);
      setCode('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function disableMfa(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminFetch('auth/mfa/disable', {
        method: 'POST',
        body: JSON.stringify({ password, code: disableCode }),
      });
      setNotice('MFA desactivado.');
      setPassword('');
      setDisableCode('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow text-brass">Cuenta</p>
        <h1 className="mt-2 text-4xl">Seguridad</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Autenticación en dos pasos (TOTP) y sesiones activas de tu usuario. Los cambios se validan en el servidor.
        </p>
      </div>

      {error ? <p className="notice notice-error">{error}</p> : null}
      {notice ? <p className="notice notice-ok">{notice}</p> : null}

      <section className="surface rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl">Autenticación en dos pasos</h2>
          <span className="rounded-full bg-ink/5 px-3 py-1 text-xs uppercase tracking-[0.12em]">
            {mfaEnabled === null ? 'Cargando…' : mfaEnabled ? 'Activada' : 'Desactivada'}
          </span>
        </div>

        {!mfaEnabled ? (
          <div className="mt-4 space-y-4">
            {!setup ? (
              <>
                <p className="text-sm text-ink/65">
                  Genera un secreto TOTP compatible con aplicaciones como Authy, Google Authenticator o 1Password.
                </p>
                <button type="button" className="btn btn-primary px-4 py-2 text-xs" onClick={startSetup} disabled={busy}>
                  {busy ? 'Generando…' : 'Configurar MFA'}
                </button>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-ink/10 bg-white/70 p-4 text-sm">
                  <p className="text-xs uppercase tracking-[0.12em] text-ink/50">Secreto manual</p>
                  <code className="mt-1 block break-all text-xs">{setup.secret}</code>
                  <p className="mt-3 text-xs uppercase tracking-[0.12em] text-ink/50">URI de enrolamiento</p>
                  <code className="mt-1 block break-all text-xs">{setup.otpauthUri}</code>
                </div>
                <form onSubmit={enableMfa} className="flex flex-wrap items-end gap-3">
                  <div className="field">
                    <label htmlFor="mfaEnableCode">Código de 6 dígitos</label>
                    <input
                      id="mfaEnableCode"
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary px-4 py-2 text-xs" disabled={busy}>
                    {busy ? 'Verificando…' : 'Activar MFA'}
                  </button>
                </form>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={disableMfa} className="mt-4 grid gap-4 sm:grid-cols-2">
            <p className="text-sm text-ink/65 sm:col-span-2">
              Para desactivar MFA confirma tu contraseña actual y un código TOTP vigente.
            </p>
            <div className="field">
              <label htmlFor="mfaDisablePassword">Contraseña actual</label>
              <input
                id="mfaDisablePassword"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="mfaDisableCode">Código TOTP</label>
              <input
                id="mfaDisableCode"
                value={disableCode}
                onChange={(event) => setDisableCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-ghost px-4 py-2 text-xs" disabled={busy}>
                {busy ? 'Procesando…' : 'Desactivar MFA'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="surface rounded-2xl p-6">
        <h2 className="text-2xl">Sesiones activas</h2>
        <p className="mt-1 text-sm text-ink/60">
          Cada inicio de sesión crea una sesión con refresh token rotativo. Al cambiar la contraseña se revocan todas.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-bone-dim/60 uppercase tracking-[0.1em] text-ink/55">
              <tr>
                <th className="px-4 py-3">Creada</th>
                <th className="px-4 py-3">Último uso</th>
                <th className="px-4 py-3">Expira</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">Agente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-4 text-ink/55">
                    Sin sesiones activas registradas.
                  </td>
                </tr>
              ) : (
                sessions.map((session) => (
                  <tr key={session.id}>
                    <td className="px-4 py-3">{new Date(session.createdAt).toLocaleString('es-CO')}</td>
                    <td className="px-4 py-3">
                      {session.lastUsedAt ? new Date(session.lastUsedAt).toLocaleString('es-CO') : '—'}
                    </td>
                    <td className="px-4 py-3">{new Date(session.expiresAt).toLocaleString('es-CO')}</td>
                    <td className="px-4 py-3">{session.ip ?? '—'}</td>
                    <td className="max-w-[240px] truncate px-4 py-3">{session.userAgent ?? '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

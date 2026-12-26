'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [orgSlug, setOrgSlug] = useState('cumbre');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function requestReset(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/auth/password/request-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), orgSlug: orgSlug.trim() || undefined }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error((payload as { message?: string }).message ?? 'No se pudo procesar la solicitud');
      setNotice('Si el correo pertenece a una cuenta activa, recibirás un enlace de recuperación en minutos.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmReset(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword.length < 10) {
      setError('La contraseña debe tener al menos 10 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('La confirmación no coincide con la contraseña.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/auth/password/confirm-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error((payload as { message?: string }).message ?? 'Token inválido o expirado');
      setNotice('Contraseña actualizada. Ya puedes iniciar sesión con la nueva clave.');
      setNewPassword('');
      setConfirmPassword('');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (token) {
    return (
      <form onSubmit={confirmReset} className="space-y-4">
        <div className="field">
          <label htmlFor="newPassword">Contraseña nueva</label>
          <input
            id="newPassword"
            type="password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            minLength={10}
            autoComplete="new-password"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="confirmPassword">Confirmar contraseña</label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            minLength={10}
            autoComplete="new-password"
            required
          />
        </div>
        {error ? <p className="notice notice-error">{error}</p> : null}
        {notice ? <p className="notice notice-ok">{notice}</p> : null}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Guardando…' : 'Cambiar contraseña'}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={requestReset} className="space-y-4">
      <div className="field">
        <label htmlFor="orgSlug">Organización</label>
        <input id="orgSlug" value={orgSlug} onChange={(event) => setOrgSlug(event.target.value)} required />
      </div>
      <div className="field">
        <label htmlFor="email">Correo</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="username"
          required
        />
      </div>
      {error ? <p className="notice notice-error">{error}</p> : null}
      {notice ? <p className="notice notice-ok">{notice}</p> : null}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? 'Enviando…' : 'Solicitar enlace'}
      </button>
    </form>
  );
}

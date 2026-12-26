'use client';

import { useState } from 'react';
import { publicPost } from '@/lib/client';

export function FanForm({ artistSlug, accent }: { artistSlug: string; accent?: string }) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [already, setAlready] = useState(false);
  const [consent, setConsent] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('loading');
    setMessage('');
    try {
      const result = await publicPost<{ subscribed: boolean; alreadySubscribed: boolean }>('/fans', {
        artistSlug,
        email: String(data.get('email') ?? ''),
        name: String(data.get('name') ?? '') || undefined,
        country: String(data.get('country') ?? '') || undefined,
        consent,
      });
      setAlready(result.alreadySubscribed);
      setStatus('done');
      form.reset();
      setConsent(false);
    } catch (error) {
      setMessage((error as Error).message);
      setStatus('error');
    }
  }

  if (status === 'done') {
    return (
      <p className="rounded-lg bg-bone/10 p-4 text-sm">
        {already
          ? 'Este correo ya estaba suscrito. Actualizamos tu consentimiento.'
          : 'Suscripción registrada con consentimiento. Recibirás novedades del artista.'}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs uppercase tracking-[0.12em] opacity-60">Correo</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          className="rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-inherit"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs uppercase tracking-[0.12em] opacity-60">Nombre (opcional)</span>
          <input
            name="name"
            autoComplete="name"
            className="rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm text-inherit"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs uppercase tracking-[0.12em] opacity-60">País (opcional)</span>
          <input
            name="country"
            maxLength={2}
            placeholder="CO"
            className="rounded-md border border-white/20 bg-black/20 px-3 py-2 text-sm uppercase text-inherit"
          />
        </label>
      </div>
      <label className="flex items-start gap-2 text-xs opacity-75">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          required
          className="mt-0.5"
        />
        <span>
          Autorizo el tratamiento de mi correo para recibir novedades del artista. Puedo solicitar la baja en
          cualquier momento.
        </span>
      </label>
      {status === 'error' ? <p className="text-xs text-red-300">{message}</p> : null}
      <button
        type="submit"
        disabled={status === 'loading'}
        className="btn btn-primary w-full py-2 text-sm"
        style={accent ? { background: accent } : undefined}
      >
        {status === 'loading' ? 'Enviando…' : 'Suscribirme'}
      </button>
    </form>
  );
}

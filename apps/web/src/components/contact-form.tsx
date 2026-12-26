'use client';

import { useState } from 'react';
import { publicPost } from '@/lib/client';

export function ContactForm() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const str = (key: string) => String(data.get(key) ?? '').trim();
    setStatus('loading');
    setMessage('');
    try {
      await publicPost<{ received: boolean }>('/contact', {
        name: str('name'),
        email: str('email'),
        phone: str('phone') || undefined,
        subject: str('subject'),
        message: str('message'),
        consent,
      });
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
      <div className="notice notice-ok">
        <p className="font-semibold">Mensaje registrado.</p>
        <p className="mt-2 text-sm">El equipo responderá al correo indicado. No se ha enviado un correo automático si SMTP no está configurado.</p>
        <button type="button" className="btn btn-ghost mt-4 px-4 py-2 text-xs" onClick={() => setStatus('idle')}>
          Enviar otro mensaje
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="name">Nombre *</label>
          <input id="name" name="name" required minLength={2} maxLength={160} />
        </div>
        <div className="field">
          <label htmlFor="email">Correo *</label>
          <input id="email" name="email" type="email" required />
        </div>
        <div className="field">
          <label htmlFor="phone">Teléfono</label>
          <input id="phone" name="phone" maxLength={40} />
        </div>
        <div className="field">
          <label htmlFor="subject">Asunto *</label>
          <input id="subject" name="subject" required minLength={3} maxLength={180} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="message">Mensaje * (mínimo 10 caracteres)</label>
        <textarea id="message" name="message" required minLength={10} maxLength={5000} rows={6} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1"
        />
        <span>Autorizo el tratamiento de mis datos para que el equipo responda a este mensaje.</span>
      </label>
      {status === 'error' ? <p className="notice notice-error">{message}</p> : null}
      <button type="submit" className="btn btn-primary" disabled={status === 'loading'}>
        {status === 'loading' ? 'Enviando…' : 'Enviar mensaje'}
      </button>
    </form>
  );
}

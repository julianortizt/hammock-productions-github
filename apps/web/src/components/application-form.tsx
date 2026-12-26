'use client';

import { useMemo, useState } from 'react';
import { publicPost } from '@/lib/client';
import type { TalentCall } from '@/lib/api';
import { PLATFORM_OPTIONS } from '@/lib/platforms';

export function ApplicationForm({ calls }: { calls: TalentCall[] }) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<string | null>(null);
  const initialCall = useMemo(() => calls[0]?.id ?? '', [calls]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const str = (key: string) => String(data.get(key) ?? '').trim();
    const optional = (key: string) => str(key) || undefined;
    const social: Record<string, string> = {};
    for (const option of PLATFORM_OPTIONS) {
      const value = str(option.value);
      if (value) social[option.value] = value;
    }
    const payload: Record<string, unknown> = {
      callId: str('callId') || undefined,
      fullName: str('fullName'),
      stageName: optional('stageName'),
      birthDate: optional('birthDate'),
      country: str('country').toUpperCase(),
      city: str('city'),
      experienceYears: str('experienceYears') ? Number(str('experienceYears')) : undefined,
      bio: str('bio'),
      repertoire: optional('repertoire'),
      influences: optional('influences'),
      availability: optional('availability'),
      email: str('email'),
      phone: optional('phone'),
      socialLinks: Object.keys(social).length > 0 ? social : undefined,
      consentData: data.get('consentData') === 'on',
      consentMarketing: data.get('consentMarketing') === 'on',
    };
    setStatus('loading');
    setMessage('');
    try {
      const result = await publicPost<{ id: string; applicationNumber?: string }>('/talent/applications', payload);
      setReceipt(result.applicationNumber ?? result.id);
      setStatus('done');
      form.reset();
    } catch (error) {
      setMessage((error as Error).message);
      setStatus('error');
    }
  }

  if (status === 'done') {
    return (
      <div className="notice notice-ok">
        <p className="font-semibold">Postulación registrada.</p>
        <p className="mt-2 text-sm">
          Referencia: <span className="font-mono">{receipt}</span>. El equipo de talento revisará el material
          según los criterios publicados. Guarda esta referencia para cualquier consulta.
        </p>
        <button type="button" className="btn btn-ghost mt-4 px-4 py-2 text-xs" onClick={() => setStatus('idle')}>
          Enviar otra postulación
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {calls.length > 0 ? (
        <div className="field">
          <label htmlFor="callId">Convocatoria</label>
          <select id="callId" name="callId" defaultValue={initialCall}>
            {calls.map((call) => (
              <option key={call.id} value={call.id}>
                {call.title} — cierra {new Date(call.closesAt).toLocaleDateString('es-CO')}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="notice">
          No hay convocatorias abiertas. Puedes enviar tu perfil igualmente; quedará registrado para revisión
          cuando se abra el próximo proceso.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="fullName">Nombre completo *</label>
          <input id="fullName" name="fullName" required minLength={2} maxLength={160} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="stageName">Nombre artístico</label>
          <input id="stageName" name="stageName" maxLength={140} />
        </div>
        <div className="field">
          <label htmlFor="email">Correo *</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="phone">Teléfono</label>
          <input id="phone" name="phone" maxLength={40} autoComplete="tel" />
        </div>
        <div className="field">
          <label htmlFor="city">Ciudad *</label>
          <input id="city" name="city" required minLength={2} maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="country">País (ISO 2) *</label>
          <input id="country" name="country" required minLength={2} maxLength={2} defaultValue="CO" className="uppercase" />
        </div>
        <div className="field">
          <label htmlFor="birthDate">Fecha de nacimiento</label>
          <input id="birthDate" name="birthDate" type="date" />
          <span className="hint">Si eres menor de edad, el equipo solicitará autorización de tu tutor.</span>
        </div>
        <div className="field">
          <label htmlFor="experienceYears">Años de experiencia</label>
          <input id="experienceYears" name="experienceYears" type="number" min={0} max={70} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="bio">Presentación artística * (mínimo 30 caracteres)</label>
        <textarea id="bio" name="bio" required minLength={30} maxLength={8000} rows={5} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="repertoire">Repertorio</label>
          <textarea id="repertoire" name="repertoire" rows={3} maxLength={4000} />
        </div>
        <div className="field">
          <label htmlFor="influences">Influencias</label>
          <textarea id="influences" name="influences" rows={3} maxLength={2000} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="availability">Disponibilidad para viajar / ensayos</label>
        <input id="availability" name="availability" maxLength={1000} />
      </div>

      <fieldset className="rounded-lg border border-ink/15 p-4">
        <legend className="px-2 text-xs font-semibold uppercase tracking-[0.12em] opacity-70">
          Enlaces de material
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {PLATFORM_OPTIONS.map((option) => (
            <div className="field" key={option.value}>
              <label htmlFor={`red-${option.value}`}>
                {option.label}
                <span className="ml-1 text-[0.65rem] uppercase tracking-wide text-ink/45">{option.group}</span>
              </label>
              <input id={`red-${option.value}`} name={option.value} type="url" placeholder="https://" />
            </div>
          ))}
        </div>
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consentData" required className="mt-1" />
        <span>
          Autorizo el tratamiento de mis datos para la evaluación de esta postulación, conforme a la política
          de privacidad. *
        </span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consentMarketing" className="mt-1" />
        <span>Quiero recibir comunicaciones sobre futuras convocatorias (opcional).</span>
      </label>

      {status === 'error' ? <p className="notice notice-error">{message}</p> : null}
      <button type="submit" className="btn btn-primary" disabled={status === 'loading'}>
        {status === 'loading' ? 'Enviando…' : 'Enviar postulación'}
      </button>
      <p className="text-xs text-ink/55">
        Los datos se almacenan en la plataforma y solo los revisa el equipo autorizado. No se publican
        automáticamente.
      </p>
    </form>
  );
}

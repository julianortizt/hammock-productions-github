'use client';

import { useState } from 'react';
import { publicPost } from '@/lib/client';
import type { RosterArtist } from '@/lib/api';

export function BookingForm({ artists }: { artists: RosterArtist[] }) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [reference, setReference] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const str = (key: string) => String(data.get(key) ?? '').trim();
    const optional = (key: string) => str(key) || undefined;
    const payload: Record<string, unknown> = {
      artistSlug: str('artistSlug'),
      eventName: str('eventName'),
      eventType: str('eventType'),
      eventDate: str('eventDate'),
      startTime: optional('startTime'),
      endTime: optional('endTime'),
      venueName: optional('venueName'),
      city: str('city'),
      country: str('country').toUpperCase(),
      capacity: str('capacity') ? Number(str('capacity')) : undefined,
      audienceType: optional('audienceType'),
      budgetAmount: str('budgetAmount') ? Number(str('budgetAmount')) : undefined,
      currency: str('currency') || undefined,
      services: data.getAll('services').map(String),
      technicalRequirements: optional('technicalRequirements'),
      notes: optional('notes'),
      contactName: str('contactName'),
      company: optional('company'),
      contactEmail: str('contactEmail'),
      contactPhone: optional('contactPhone'),
      taxId: optional('taxId'),
      address: optional('address'),
    };
    setStatus('loading');
    setMessage('');
    try {
      const result = await publicPost<{ reference: string; message: string }>('/bookings', payload);
      setReference(result.reference);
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
        <p className="font-semibold">Solicitud recibida.</p>
        <p className="mt-2 text-sm">
          Radicado: <span className="font-mono">{reference}</span>. El equipo revisará disponibilidad y te
          responderá por correo. Esta confirmación no constituye un contrato ni la confirmación del evento.
        </p>
        <button type="button" className="btn btn-ghost mt-4 px-4 py-2 text-xs" onClick={() => setStatus('idle')}>
          Enviar otra solicitud
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="field">
        <label htmlFor="artistSlug">Artista *</label>
        <select id="artistSlug" name="artistSlug" required defaultValue="">
          <option value="" disabled>
            Selecciona un artista
          </option>
          {artists.map((artist) => (
            <option key={artist.id} value={artist.slug}>
              {artist.stageName}
            </option>
          ))}
        </select>
        {artists.length === 0 ? (
          <span className="hint">No hay artistas disponibles para contratación en este momento.</span>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field sm:col-span-2">
          <label htmlFor="eventName">Nombre del evento *</label>
          <input id="eventName" name="eventName" required minLength={3} maxLength={180} />
        </div>
        <div className="field">
          <label htmlFor="eventType">Tipo de evento *</label>
          <select id="eventType" name="eventType" required defaultValue="concierto">
            <option value="concierto">Concierto</option>
            <option value="festival">Festival</option>
            <option value="privado">Evento privado</option>
            <option value="corporativo">Corporativo</option>
            <option value="radio">Radio / prensa</option>
            <option value="otro">Otro</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="eventDate">Fecha del evento *</label>
          <input id="eventDate" name="eventDate" type="date" required />
        </div>
        <div className="field">
          <label htmlFor="startTime">Hora de inicio</label>
          <input id="startTime" name="startTime" type="time" />
        </div>
        <div className="field">
          <label htmlFor="endTime">Hora de fin</label>
          <input id="endTime" name="endTime" type="time" />
        </div>
        <div className="field sm:col-span-2">
          <label htmlFor="venueName">Escenario / venue</label>
          <input id="venueName" name="venueName" maxLength={180} />
        </div>
        <div className="field">
          <label htmlFor="city">Ciudad *</label>
          <input id="city" name="city" required maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="country">País (ISO 2) *</label>
          <input id="country" name="country" required minLength={2} maxLength={2} defaultValue="CO" className="uppercase" />
        </div>
        <div className="field">
          <label htmlFor="capacity">Aforo estimado</label>
          <input id="capacity" name="capacity" type="number" min={0} />
        </div>
        <div className="field">
          <label htmlFor="audienceType">Público</label>
          <input id="audienceType" name="audienceType" maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="budgetAmount">Presupuesto estimado</label>
          <input id="budgetAmount" name="budgetAmount" type="number" min={0} step="0.01" />
        </div>
        <div className="field">
          <label htmlFor="currency">Moneda</label>
          <select id="currency" name="currency" defaultValue="COP">
            <option value="COP">COP</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="MXN">MXN</option>
          </select>
        </div>
      </div>

      <fieldset className="rounded-lg border border-ink/15 p-4">
        <legend className="px-2 text-xs font-semibold uppercase tracking-[0.12em] opacity-70">
          Servicios requeridos
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {['Presentación en vivo', 'Meet & greet', 'Prensa', 'Backline', 'Sonido e iluminación'].map((service) => (
            <label key={service} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="services" value={service.toLowerCase()} />
              {service}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="technicalRequirements">Requerimientos técnicos</label>
        <textarea id="technicalRequirements" name="technicalRequirements" rows={3} maxLength={5000} />
      </div>

      <fieldset className="rounded-lg border border-ink/15 p-4">
        <legend className="px-2 text-xs font-semibold uppercase tracking-[0.12em] opacity-70">
          Datos de contacto
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="contactName">Nombre de contacto *</label>
            <input id="contactName" name="contactName" required minLength={2} maxLength={160} />
          </div>
          <div className="field">
            <label htmlFor="company">Empresa / organización</label>
            <input id="company" name="company" maxLength={180} />
          </div>
          <div className="field">
            <label htmlFor="contactEmail">Correo *</label>
            <input id="contactEmail" name="contactEmail" type="email" required />
          </div>
          <div className="field">
            <label htmlFor="contactPhone">Teléfono</label>
            <input id="contactPhone" name="contactPhone" maxLength={40} />
          </div>
          <div className="field">
            <label htmlFor="taxId">NIT / RUT</label>
            <input id="taxId" name="taxId" maxLength={60} />
          </div>
          <div className="field">
            <label htmlFor="address">Dirección</label>
            <input id="address" name="address" maxLength={300} />
          </div>
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="notes">Notas adicionales</label>
        <textarea id="notes" name="notes" rows={3} maxLength={5000} />
      </div>

      {status === 'error' ? <p className="notice notice-error">{message}</p> : null}
      <button type="submit" className="btn btn-primary" disabled={status === 'loading'}>
        {status === 'loading' ? 'Enviando…' : 'Enviar solicitud'}
      </button>
      <p className="text-xs text-ink/55">
        El envío crea una solicitud real en el sistema. La confirmación del evento requiere cotización,
        contrato firmado y depósito, según las políticas de la agencia.
      </p>
    </form>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { adminFetch, asArray } from '@/lib/admin-api';

type AiStatus = {
  configured: boolean;
  status: string;
  message?: string;
  service?: Record<string, unknown>;
};

type AiResult = {
  task: string;
  provider: string;
  model: string;
  mode: string;
  content: string;
  warnings?: string[];
  disclaimer: string;
};

const tasks = [
  { value: 'artist_bio', label: 'Biografía de artista' },
  { value: 'press_release', label: 'Nota de prensa' },
  { value: 'social_caption', label: 'Texto para redes' },
  { value: 'campaign_ideas', label: 'Ideas de campaña' },
  { value: 'email_draft', label: 'Correo' },
  { value: 'contract_summary', label: 'Resumen de contrato' },
  { value: 'talent_summary', label: 'Resumen de candidatura' },
  { value: 'market_brief', label: 'Informe de mercado' },
];

export default function AdminAiPage() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [artists, setArtists] = useState<Array<{ id: string; stageName: string }>>([]);
  const [task, setTask] = useState('artist_bio');
  const [artistId, setArtistId] = useState('');
  const [input, setInput] = useState('');
  const [result, setResult] = useState<AiResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void adminFetch<AiStatus>('ai/status')
      .then(setStatus)
      .catch((err) => setStatus({ configured: false, status: 'error', message: (err as Error).message }));
    void adminFetch<unknown>('artists')
      .then((payload) => setArtists(asArray<{ id: string; stageName: string }>(payload)))
      .catch(() => setArtists([]));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const payload = await adminFetch<AiResult>('ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          task,
          input,
          ...(artistId ? { artistId } : {}),
        }),
      });
      setResult(payload);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl">Asistente de IA</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink/65">
          Apoyo editorial y de análisis. Toda salida requiere revisión humana y nunca ejecuta publicaciones,
          gastos ni decisiones contractuales por sí sola.
        </p>
      </div>

      <section className="rounded-sm border border-ink/12 bg-bone p-5">
        <p className="eyebrow text-ink/45">Estado del servicio</p>
        {status ? (
          <div className="mt-2 text-sm">
            <p>
              <strong>{status.status}</strong>
              {status.configured ? ' · AI_SERVICE_URL configurada' : ' · AI_SERVICE_URL no configurada'}
            </p>
            {status.message ? <p className="mt-1 text-ink/60">{status.message}</p> : null}
            {status.service ? (
              <pre className="mt-2 max-h-32 overflow-auto rounded bg-bone-dim/60 p-3 text-[0.7rem]">
                {JSON.stringify(status.service, null, 2)}
              </pre>
            ) : null}
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink/55">Consultando…</p>
        )}
      </section>

      <form onSubmit={submit} className="space-y-4 rounded-sm border border-ink/12 bg-bone p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="task">Tarea</label>
            <select id="task" value={task} onChange={(event) => setTask(event.target.value)}>
              {tasks.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="artist">Artista (opcional)</label>
            <select id="artist" value={artistId} onChange={(event) => setArtistId(event.target.value)}>
              <option value="">Sin artista</option>
              {artists.map((artist) => (
                <option key={artist.id} value={artist.id}>
                  {artist.stageName}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="input">Contexto o instrucción</label>
          <textarea
            id="input"
            rows={6}
            required
            minLength={5}
            maxLength={8000}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Describe el encargo con datos verificables: ciudad, género, lanzamiento, público…"
          />
        </div>
        {error ? <p className="notice notice-error">{error}</p> : null}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Generando…' : 'Solicitar borrador'}
        </button>
      </form>

      {result ? (
        <section className="rounded-sm border border-brass/40 bg-bone p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow text-brass">
              {result.provider} · {result.model} · {result.mode}
            </p>
            <span className="rounded-full bg-bone-dim px-3 py-1 text-xs">Requiere aprobación humana</span>
          </div>
          <div className="prose-editorial mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink/80">
            {result.content}
          </div>
          {result.warnings?.length ? (
            <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-ink/60">
              {result.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}
          <p className="mt-4 border-t border-ink/10 pt-3 text-xs text-ink/50">{result.disclaimer}</p>
        </section>
      ) : null}
    </div>
  );
}

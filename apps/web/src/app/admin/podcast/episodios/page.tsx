'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch, asArray } from '@/lib/admin-api';

interface Episode {
  id: string;
  title: string;
  description: string | null;
  audioUrl: string | null;
  publishedAt: string | null;
}

interface Podcast {
  id: string;
  title: string;
}

interface EpisodeForm {
  title: string;
  description: string;
  audioUrl: string;
  publishedAt: string;
}

const EMPTY_FORM: EpisodeForm = { title: '', description: '', audioUrl: '', publishedAt: '' };

export default function AdminPodcastEpisodesPage() {
  const [podcasts, setPodcasts] = useState<Podcast[]>([]);
  const [podcastId, setPodcastId] = useState<string>('');
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<EpisodeForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadPodcasts = useCallback(async () => {
    try {
      const payload = await adminFetch<unknown>('podcasts');
      setPodcasts(asArray<Record<string, unknown>>(payload).map((row) => ({ id: String(row.id), title: String(row.title ?? '') })));
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  const loadEpisodes = useCallback(async (podcast: string) => {
    setLoading(true);
    setError('');
    try {
      const payload = await adminFetch<unknown>(`podcasts/${podcast}/episodes`);
      setEpisodes(asArray<Episode>(payload));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPodcasts();
  }, [loadPodcasts]);

  useEffect(() => {
    if (!podcastId) return;
    void loadEpisodes(podcastId);
  }, [podcastId, loadEpisodes]);

  function selectPodcast(id: string) {
    setPodcastId(id);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function onCreateEpisode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {
      title: String(data.get('title') ?? '').trim(),
      description: data.get('description') ? String(data.get('description')) : null,
      audioUrl: data.get('audioUrl') ? String(data.get('audioUrl')) : null,
      publishedAt: data.get('publishedAt') ? String(data.get('publishedAt')) : null,
    };
    if (!body.title) {
      setError('El título es obligatorio.');
      return;
    }
    try {
      await adminFetch(`podcasts/${podcastId}/episodes`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setNotice('Episodio creado correctamente.');
      setForm(EMPTY_FORM);
      await loadEpisodes(podcastId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onUpdateEpisode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId) return;
    const data = new FormData(event.currentTarget);
    const body: Record<string, unknown> = {};
    const title = String(data.get('title') ?? '').trim();
    if (title) body.title = title;
    if (data.get('description') !== null) body.description = String(data.get('description'));
    if (data.get('audioUrl') !== null) body.audioUrl = String(data.get('audioUrl'));
    if (data.get('publishedAt') !== null) body.publishedAt = String(data.get('publishedAt'));
    try {
      await adminFetch(`podcasts/${podcastId}/episodes/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setNotice('Episodio actualizado correctamente.');
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadEpisodes(podcastId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onDeleteEpisode(episode: Episode) {
    if (!window.confirm(`Confirmar: eliminar «${episode.title}»?`)) return;
    try {
      await adminFetch(`podcasts/${podcastId}/episodes/${episode.id}`, { method: 'DELETE' });
      setNotice('Episodio eliminado.');
      await loadEpisodes(podcastId);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function startEdit(episode: Episode) {
    setEditingId(episode.id);
    setForm({
      title: episode.title,
      description: episode.description ?? '',
      audioUrl: episode.audioUrl ?? '',
      publishedAt: episode.publishedAt ? String(new Date(episode.publishedAt)).slice(0, 10) : '',
    });
  }

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-4xl">Episodios de podcasts</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Selecciona un podcast para ver y gestionar sus episodios.
        </p>
      </div>

      {error ? <p className="notice notice-error">{error}</p> : null}
      {notice ? <p className="notice notice-ok">{notice}</p> : null}

      <div className="space-y-2">
        <label htmlFor="ep-podcast">Podcast</label>
        <select id="ep-podcast" value={podcastId} onChange={(event) => selectPodcast(event.target.value)}>
          <option value="">Seleccionar…</option>
          {podcasts.map((podcast) => (
            <option key={podcast.id} value={podcast.id}>{podcast.title}</option>
          ))}
        </select>
      </div>

      {podcastId ? (
        <>
          <details className="rounded-xl border border-ink/15 bg-bone p-5">
            <summary className="cursor-pointer font-semibold">{editingId ? 'Editar episodio' : 'Nuevo episodio'}</summary>
            <form onSubmit={editingId ? onUpdateEpisode : onCreateEpisode} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="field">
                <label htmlFor="ep-title">Título</label>
                <input id="ep-title" name="title" defaultValue={form.title} required />
              </div>
              <div className="field">
                <label htmlFor="ep-description">Descripción</label>
                <textarea id="ep-description" name="description" rows={2} defaultValue={form.description} />
              </div>
              <div className="field">
                <label htmlFor="ep-audio">URL del audio</label>
                <input id="ep-audio" name="audioUrl" placeholder="https://…" defaultValue={form.audioUrl} />
              </div>
              <div className="field">
                <label htmlFor="ep-published">Fecha de publicación</label>
                <input id="ep-published" name="publishedAt" type="date" defaultValue={form.publishedAt} />
              </div>
              <div className="sm:col-span-2 flex gap-2">
                <button type="submit" className="btn btn-primary">Guardar</button>
                {editingId ? (
                  <button type="button" className="btn btn-ghost" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}>
                    Cancelar
                  </button>
                ) : null}
              </div>
            </form>
          </details>

          <div className="overflow-hidden rounded-xl border border-ink/15 bg-bone">
            <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
              <p className="text-sm font-semibold">Episodios ({episodes.length})</p>
            </div>
            {loading ? (
              <p className="p-6 text-sm text-ink/55">Cargando datos reales…</p>
            ) : episodes.length === 0 ? (
              <p className="p-6 text-sm text-ink/55">No hay episodios para este podcast.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-bone-dim/60 uppercase tracking-[0.1em] text-ink/55">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Título</th>
                      <th className="px-4 py-3 font-semibold">Descripción</th>
                      <th className="px-4 py-3 font-semibold">Audio</th>
                      <th className="px-4 py-3 font-semibold">Publicada</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/10">
                    {episodes.map((episode) => (
                      <tr key={episode.id}>
                        <td className="px-4 py-3">{episode.title}</td>
                        <td className="px-4 py-3">{episode.description ?? '—'}</td>
                        <td className="px-4 py-3">{episode.audioUrl ? <a href={episode.audioUrl} target="_blank" rel="noreferrer noopener">Escuchar</a> : '—'}</td>
                        <td className="px-4 py-3">{episode.publishedAt ? new Date(episode.publishedAt).toLocaleDateString('es-CO') : '—'}</td>
                        <td className="px-4 py-3">
                          <button type="button" className="btn btn-ghost px-3 py-1 text-xs" onClick={() => startEdit(episode)}>Editar</button>
                          {' '}
                          <button type="button" className="btn btn-ghost px-3 py-1 text-xs" onClick={() => void onDeleteEpisode(episode)}>Eliminar</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

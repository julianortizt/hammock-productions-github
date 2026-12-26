"use client";

import { useEffect, useMemo, useState } from "react";

type ApiEpisode = {
  id?: string | null;
  title?: string | null;
  description?: string | null;
  audioUrl?: string | null;
  publishedAt?: string | null;
};

type ApiPodcast = {
  id?: string | null;
  title?: string | null;
  description?: string | null;
  artistName?: string | null;
  artist?: { stageName?: string | null } | null;
  episodes?: ApiEpisode[] | null;
};

type EpisodeItem = {
  key: string;
  podcastId: string;
  podcastTitle: string;
  artistName: string | null;
  id: string;
  title: string;
  description: string | null;
  audioUrl: string | null;
  publishedAt: string | null;
};

type PodcastGroup = {
  id: string;
  title: string;
  description: string | null;
  artistName: string | null;
  episodes: EpisodeItem[];
};

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizePodcasts(payload: unknown): PodcastGroup[] {
  const rawList: ApiPodcast[] = Array.isArray(payload)
    ? (payload as ApiPodcast[])
    : payload && typeof payload === 'object' && Array.isArray((payload as { podcasts?: unknown }).podcasts)
      ? ((payload as { podcasts: ApiPodcast[] }).podcasts)
      : [];

  return rawList.map((podcast, podcastIndex) => {
    const podcastId = cleanText(podcast?.id) ?? `podcast-${podcastIndex}`;
    const artistName = cleanText(podcast?.artistName) ?? cleanText(podcast?.artist?.stageName);
    const podcastTitle = cleanText(podcast?.title) ?? "Podcast";
    const rawEpisodes = Array.isArray(podcast?.episodes) ? podcast.episodes : [];
    const episodes: EpisodeItem[] = rawEpisodes.map((episode, episodeIndex) => {
      const id = cleanText(episode?.id) ?? `${podcastId}-episode-${episodeIndex}`;
      return {
        key: `${podcastId}:${id}`,
        podcastId,
        podcastTitle,
        artistName,
        id,
        title: cleanText(episode?.title) ?? "Episodio sin título",
        description: cleanText(episode?.description),
        audioUrl: cleanText(episode?.audioUrl),
        publishedAt: cleanText(episode?.publishedAt),
      };
    });
    return {
      id: podcastId,
      title: podcastTitle,
      description: cleanText(podcast?.description),
      artistName,
      episodes,
    };
  });
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

export default function PodcastsPage() {
  const [podcasts, setPodcasts] = useState<PodcastGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeArtist, setActiveArtist] = useState("Todos");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/v1/podcasts", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error(`No se pudieron cargar los podcasts (error ${response.status}).`);
        }
        const data = await response.json();
        if (!cancelled) setPodcasts(normalizePodcasts(data));
      } catch (err) {
        if (!cancelled) {
          setPodcasts([]);
          setError((err as Error).message || "No se pudieron cargar los podcasts.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const artists = useMemo(() => {
    const names = new Set<string>();
    for (const podcast of podcasts) {
      for (const episode of podcast.episodes) {
        if (episode.artistName) names.add(episode.artistName);
      }
    }
    return [...names].sort((a, b) => a.localeCompare(b, "es"));
  }, [podcasts]);

  const visiblePodcasts = useMemo(() => {
    return podcasts
      .map((podcast) => ({
        ...podcast,
        episodes: podcast.episodes.filter(
          (episode) => activeArtist === "Todos" || episode.artistName === activeArtist,
        ),
      }))
      .filter((podcast) => podcast.episodes.length > 0);
  }, [podcasts, activeArtist]);

  const totalEpisodes = visiblePodcasts.reduce((sum, podcast) => sum + podcast.episodes.length, 0);

  return (
    <main>
      <section className="relative overflow-hidden bg-ink text-bone grain">
        <div className="absolute inset-0 bg-[radial-gradient(700px_300px_at_80%_10%,rgba(184,137,63,0.25),transparent_60%)]" />
        <div className="wrap relative py-20 sm:py-24">
          <p className="eyebrow section-kicker text-brass-light">Contenido y cultura</p>
          <h1 className="mt-5 max-w-3xl text-5xl leading-[1.02] sm:text-6xl">Podcast, conversaciones y backstage.</h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-bone/75 sm:text-lg">
            Episodios publicados por nuestros artistas y la agencia. Solo mostramos contenido disponible en la
            plataforma.
          </p>
        </div>
      </section>

      <section className="wrap py-14">
        {!loading && artists.length > 1 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por artista">
            {["Todos", ...artists].map((artist) => (
              <button
                key={artist}
                type="button"
                aria-pressed={activeArtist === artist}
                onClick={() => setActiveArtist(artist)}
                className={
                  "rounded-full px-4 py-2 text-sm font-semibold transition " +
                  (activeArtist === artist
                    ? "bg-ink text-bone"
                    : "border border-ink/10 bg-white/70 text-ink hover:bg-white")
                }
              >
                {artist}
              </button>
            ))}
          </div>
        ) : null}

        {loading ? (
          <p className="mt-10 text-sm text-ink/60">Cargando episodios...</p>
        ) : error ? (
          <p className="notice notice-error mt-10">{error}</p>
        ) : totalEpisodes === 0 ? (
          <p className="notice mt-10">Aún no hay episodios publicados.</p>
        ) : (
          <div className="mt-10 space-y-14">
            {visiblePodcasts.map((podcast) => (
              <section key={podcast.id} aria-labelledby={`podcast-${podcast.id}`}>
                <div className="max-w-3xl">
                  <p className="eyebrow text-brass">{podcast.artistName ?? "Hammock Productions"}</p>
                  <h2 id={`podcast-${podcast.id}`} className="mt-2 text-3xl leading-tight sm:text-4xl">
                    {podcast.title}
                  </h2>
                  {podcast.description ? (
                    <p className="mt-3 text-sm leading-relaxed text-ink/65">{podcast.description}</p>
                  ) : null}
                </div>

                <div className="mt-6 grid gap-6 md:grid-cols-2">
                  {podcast.episodes.map((episode) => {
                    const published = formatDate(episode.publishedAt);
                    return (
                      <article key={episode.key} className="surface card-lift rounded-2xl p-6">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/50">
                          <span className="rounded-full bg-brass/12 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-brass">
                            {episode.podcastTitle}
                          </span>
                          {episode.artistName ? (
                            <span className="uppercase tracking-[0.12em]">{episode.artistName}</span>
                          ) : null}
                          {published ? <time dateTime={episode.publishedAt ?? undefined}>{published}</time> : null}
                        </div>
                        <h3 className="mt-4 text-2xl leading-tight">{episode.title}</h3>
                        {episode.description ? (
                          <p className="mt-3 text-sm leading-relaxed text-ink/68">{episode.description}</p>
                        ) : null}
                        {episode.audioUrl ? (
                          <audio controls className="mt-5 w-full" preload="none" src={episode.audioUrl}>
                            Tu navegador no soporta audio.
                          </audio>
                        ) : (
                          <p className="mt-5 text-xs uppercase tracking-[0.12em] text-ink/45">
                            Audio no disponible todavía.
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

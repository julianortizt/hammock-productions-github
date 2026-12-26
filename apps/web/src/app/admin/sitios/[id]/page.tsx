'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { adminFetch } from '@/lib/admin-api';
import { PLATFORM_OPTIONS } from '@/lib/platforms';

const SECTION_TYPES = [
  'hero',
  'bio',
  'music',
  'video',
  'gallery',
  'social',
  'events',
  'news',
  'press',
  'awards',
  'testimonials',
  'merch',
  'booking',
  'contact',
  'custom',
] as const;

const SECTION_LABELS: Record<string, string> = {
  hero: 'Portada (hero)',
  bio: 'Biografía',
  music: 'Música',
  video: 'Video',
  gallery: 'Galería',
  social: 'Redes sociales',
  events: 'Fechas / eventos',
  news: 'Noticias',
  press: 'Prensa',
  awards: 'Premios',
  testimonials: 'Testimonios',
  merch: 'Tienda / merch',
  booking: 'Contrataciones',
  contact: 'Contacto',
  custom: 'Sección personalizada',
};

type FieldDef = { key: string; label: string; type?: 'text' | 'textarea' | 'select' };

const SECTION_FIELDS: Record<string, FieldDef[]> = {
  hero: [
    { key: 'eyebrow', label: 'Antetítulo' },
    { key: 'title', label: 'Título' },
    { key: 'subtitle', label: 'Subtítulo', type: 'textarea' },
    { key: 'ctaLabel', label: 'Texto del botón' },
    { key: 'ctaHref', label: 'Enlace del botón', type: 'text' },
    { key: 'imageUrl', label: 'Imagen de fondo (URL)' },
  ],
  bio: [
    { key: 'title', label: 'Título' },
    { key: 'body', label: 'Biografía', type: 'textarea' },
  ],
  music: [{ key: 'title', label: 'Título' }],
  video: [
    { key: 'title', label: 'Título' },
    { key: 'url', label: 'URL del video' },
    { key: 'note', label: 'Nota' },
  ],
  gallery: [{ key: 'title', label: 'Título' }],
  social: [{ key: 'title', label: 'Título' }],
  events: [
    { key: 'title', label: 'Título' },
    { key: 'emptyText', label: 'Texto si no hay fechas' },
  ],
  news: [{ key: 'title', label: 'Título' }],
  press: [{ key: 'title', label: 'Título' }],
  awards: [{ key: 'title', label: 'Título' }],
  testimonials: [{ key: 'title', label: 'Título' }],
  merch: [{ key: 'title', label: 'Título' }],
  booking: [
    { key: 'title', label: 'Título' },
    { key: 'email', label: 'Correo de contacto' },
    { key: 'note', label: 'Nota', type: 'textarea' },
  ],
  contact: [
    { key: 'title', label: 'Título' },
    { key: 'email', label: 'Correo de contacto' },
    { key: 'note', label: 'Nota', type: 'textarea' },
  ],
  custom: [
    { key: 'title', label: 'Título' },
    { key: 'body', label: 'Contenido', type: 'textarea' },
  ],
};

type ArrayDef = { key: string; label: string; itemFields: FieldDef[] };

const SECTION_ARRAYS: Record<string, ArrayDef> = {
  music: {
    key: 'items',
    label: 'Lanzamientos / canciones',
    itemFields: [
      { key: 'title', label: 'Título' },
      { key: 'year', label: 'Año' },
      { key: 'url', label: 'Enlace (Spotify, YouTube, etc.)' },
      { key: 'note', label: 'Nota' },
    ],
  },
  gallery: {
    key: 'images',
    label: 'Imágenes',
    itemFields: [
      { key: 'url', label: 'URL de la imagen' },
      { key: 'alt', label: 'Texto alternativo' },
    ],
  },
  social: {
    key: 'links',
    label: 'Redes sociales',
    itemFields: [
      { key: 'platform', label: 'Red', type: 'select' },
      { key: 'label', label: 'Etiqueta visible' },
      { key: 'url', label: 'URL del perfil' },
    ],
  },
  news: {
    key: 'items',
    label: 'Noticias',
    itemFields: [
      { key: 'title', label: 'Título' },
      { key: 'date', label: 'Fecha' },
      { key: 'url', label: 'Enlace' },
      { key: 'text', label: 'Resumen', type: 'textarea' },
    ],
  },
  press: {
    key: 'items',
    label: 'Menciones de prensa',
    itemFields: [
      { key: 'title', label: 'Titular' },
      { key: 'source', label: 'Medio' },
      { key: 'date', label: 'Fecha' },
      { key: 'url', label: 'Enlace' },
      { key: 'text', label: 'Resumen', type: 'textarea' },
    ],
  },
  awards: {
    key: 'items',
    label: 'Premios',
    itemFields: [
      { key: 'title', label: 'Premio' },
      { key: 'org', label: 'Organización' },
      { key: 'year', label: 'Año' },
      { key: 'note', label: 'Nota' },
    ],
  },
  testimonials: {
    key: 'items',
    label: 'Testimonios',
    itemFields: [
      { key: 'author', label: 'Autor' },
      { key: 'text', label: 'Testimonio', type: 'textarea' },
      { key: 'role', label: 'Cargo / relación' },
    ],
  },
  merch: {
    key: 'items',
    label: 'Productos',
    itemFields: [
      { key: 'title', label: 'Producto' },
      { key: 'price', label: 'Precio' },
      { key: 'url', label: 'Enlace de compra' },
      { key: 'imageUrl', label: 'Imagen (URL)' },
      { key: 'note', label: 'Nota' },
    ],
  },
};

function defaultContent(type: string, artistName = '{{artist}}'): Record<string, unknown> {
  const base: Record<string, unknown> = {};
  for (const field of SECTION_FIELDS[type] ?? []) {
    base[field.key] = field.key === 'title' ? SECTION_LABELS[type] ?? type : '';
  }
  if (type === 'hero') {
    Object.assign(base, {
      eyebrow: 'Música',
      title: artistName,
      subtitle: 'Sitio oficial del artista.',
      ctaLabel: 'Escuchar',
      ctaHref: '#musica',
      imageUrl: '',
    });
  }
  const arrayDef = SECTION_ARRAYS[type];
  if (arrayDef) base[arrayDef.key] = [];
  return base;
}

function str(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  return String(value);
}

type Draft = {
  id?: string;
  type: string;
  content: Record<string, unknown>;
  isVisible: boolean;
};

type PageData = {
  id: string;
  slug: string;
  title: string;
  isHome: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  sections: Array<{ id: string; type: string; content: Record<string, unknown>; style: Record<string, unknown> | null; position: number; isVisible: boolean }>;
};

type TemplateData = { id: string; key: string; name: string; description?: string | null };

type DomainData = {
  id: string;
  hostname: string;
  verified: boolean;
  sslStatus?: string | null;
  verificationToken?: string | null;
};

type SiteData = {
  id: string;
  status: string;
  theme: Record<string, string>;
  seo: Record<string, string>;
  artist: { id: string; stageName?: string; slug?: string; imageUrl?: string; accentColor?: string };
  pages: PageData[];
  templates: TemplateData[];
  domains: DomainData[];
  versions: Array<{ id: string; version: string; note: string | null; createdAt: string }>;
};

const THEME_FIELDS: Array<{ key: string; label: string; type: 'color' | 'text' }> = [
  { key: 'bg', label: 'Fondo', type: 'color' },
  { key: 'surface', label: 'Superficie', type: 'color' },
  { key: 'ink', label: 'Texto', type: 'color' },
  { key: 'accent', label: 'Acento', type: 'color' },
  { key: 'muted', label: 'Texto secundario', type: 'color' },
  { key: 'display', label: 'Tipografía de títulos', type: 'text' },
  { key: 'body', label: 'Tipografía de texto', type: 'text' },
];

const SEO_FIELDS: FieldDef[] = [
  { key: 'title', label: 'Título SEO' },
  { key: 'description', label: 'Descripción SEO', type: 'textarea' },
  { key: 'ogImage', label: 'Imagen para redes (URL)' },
];

function toDrafts(page: PageData | undefined): Draft[] {
  return (page?.sections ?? []).map((section) => ({
    id: section.id,
    type: section.type,
    content: { ...section.content },
    isVisible: section.isVisible !== false,
  }));
}

export default function AdminWebsiteBuilderPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const [site, setSite] = useState<SiteData | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [theme, setTheme] = useState<Record<string, string>>({});
  const [seo, setSeo] = useState<Record<string, string>>({});
  const [pageMeta, setPageMeta] = useState({ title: '', seoTitle: '', seoDescription: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [newPage, setNewPage] = useState({ slug: '', title: '' });
  const [templateId, setTemplateId] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [domainInfo, setDomainInfo] = useState('');
  const [publishNote, setPublishNote] = useState('Publicación desde el constructor de sitios');
  const [openPages, setOpenPages] = useState(false);
  const [openDesign, setOpenDesign] = useState(false);
  const [openDomains, setOpenDomains] = useState(false);
  const [openVersions, setOpenVersions] = useState(false);

  const load = useCallback(async (websiteId: string, keepPageId?: string | null) => {
    setBusy(true);
    setError('');
    try {
      const data = await adminFetch<SiteData>(`websites/${websiteId}`);
      setSite(data);
      const target =
        (keepPageId ? data.pages.find((page) => page.id === keepPageId) : undefined) ??
        data.pages.find((page) => page.isHome) ??
        data.pages[0];
      setPageId(target?.id ?? null);
      setDrafts(toDrafts(target));
      setTheme({ ...data.theme });
      setSeo({ title: str(data.seo.title), description: str(data.seo.description), ogImage: str(data.seo.ogImage) });
      if (target) {
        setPageMeta({
          title: target.title,
          seoTitle: target.seoTitle ?? '',
          seoDescription: target.seoDescription ?? '',
        });
      }
      setTemplateId(data.theme?.templateId ? String(data.theme.templateId) : '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (id) void load(id);
  }, [id, load]);

  function selectPage(target: PageData) {
    setPageId(target.id);
    setDrafts(toDrafts(target));
    setPageMeta({
      title: target.title,
      seoTitle: target.seoTitle ?? '',
      seoDescription: target.seoDescription ?? '',
    });
    setMessage('');
    setError('');
  }

  function updateDraft(index: number, patch: Partial<Draft>) {
    setDrafts((prev) => prev.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  }

  function updateField(index: number, key: string, value: unknown) {
    setDrafts((prev) =>
      prev.map((draft, i) => (i === index ? { ...draft, content: { ...draft.content, [key]: value } } : draft)),
    );
  }

  function updateArrayItem(index: number, arrayKey: string, itemIndex: number, fieldKey: string, value: string) {
    setDrafts((prev) =>
      prev.map((draft, i) => {
        if (i !== index) return draft;
        const list = Array.isArray(draft.content[arrayKey])
          ? ([...(draft.content[arrayKey] as Array<Record<string, unknown>>)])
          : [];
        const current = list[itemIndex] ?? {};
        list[itemIndex] = { ...current, [fieldKey]: value };
        return { ...draft, content: { ...draft.content, [arrayKey]: list } };
      }),
    );
  }

  function addArrayItem(index: number, arrayKey: string) {
    setDrafts((prev) =>
      prev.map((draft, i) => {
        if (i !== index) return draft;
        const list = Array.isArray(draft.content[arrayKey])
          ? ([...(draft.content[arrayKey] as Array<Record<string, unknown>>)])
          : [];
        list.push({});
        return { ...draft, content: { ...draft.content, [arrayKey]: list } };
      }),
    );
  }

  function removeArrayItem(index: number, arrayKey: string, itemIndex: number) {
    setDrafts((prev) =>
      prev.map((draft, i) => {
        if (i !== index) return draft;
        const list = Array.isArray(draft.content[arrayKey])
          ? ([...(draft.content[arrayKey] as Array<Record<string, unknown>>)])
          : [];
        list.splice(itemIndex, 1);
        return { ...draft, content: { ...draft.content, [arrayKey]: list } };
      }),
    );
  }

  function addSection(type: string) {
    setDrafts((prev) => [
      ...prev,
      { type, content: defaultContent(type, site?.artist.stageName), isVisible: true },
    ]);
  }

  function removeSection(index: number) {
    setDrafts((prev) => prev.filter((_, i) => i !== index));
  }

  function moveSection(index: number, direction: -1 | 1) {
    setDrafts((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  async function saveSections() {
    if (!site || !pageId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}/pages/${pageId}/sections`, {
        method: 'PUT',
        body: JSON.stringify({
          sections: drafts.map((draft) => ({
            id: draft.id,
            type: draft.type,
            isVisible: draft.isVisible,
            content: draft.content,
          })),
        }),
      });
      await load(site.id, pageId);
      setMessage('Secciones guardadas. Recuerda publicar para que se vean en el sitio.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveDesign() {
    if (!site) return;
    const cleanTheme: Record<string, string> = {};
    for (const field of THEME_FIELDS) {
      if (theme[field.key]) cleanTheme[field.key] = theme[field.key]!;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          theme: cleanTheme,
          seo: { ...site.seo, title: seo.title, description: seo.description, ...(seo.ogImage ? { ogImage: seo.ogImage } : {}) },
        }),
      });
      await load(site.id, pageId);
      setMessage('Tema y SEO guardados.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function savePageMeta() {
    if (!site || !pageId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}/pages/${pageId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: pageMeta.title,
          seoTitle: pageMeta.seoTitle || undefined,
          seoDescription: pageMeta.seoDescription || undefined,
        }),
      });
      await load(site.id, pageId);
      setMessage('Datos de la página guardados.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function createPage() {
    if (!site || !newPage.slug || !newPage.title) {
      setError('Ingresa slug y título de la página.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const created = await adminFetch<{ id: string }>(`websites/${site.id}/pages`, {
        method: 'POST',
        body: JSON.stringify({ slug: newPage.slug.trim().toLowerCase(), title: newPage.title.trim() }),
      });
      setNewPage({ slug: '', title: '' });
      await load(site.id, created.id);
      setMessage('Página creada.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function deletePage(target: PageData) {
    if (!site || target.isHome) return;
    if (!window.confirm(`Eliminar la página «${target.title}» y todas sus secciones?`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}/pages/${target.id}`, { method: 'DELETE' });
      await load(site.id, null);
      setMessage('Página eliminada.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function applyTemplate() {
    if (!site || !templateId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}/apply-template/${templateId}`, { method: 'POST', body: '{}' });
      await load(site.id, pageId);
      setOpenDesign(true);
      setMessage('Plantilla aplicada al tema. Revisa el diseño y publica.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!site) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ publicationNote: publishNote || 'Publicación desde el constructor' }),
      });
      await load(site.id, pageId);
      setMessage('Sitio publicado. Se creó una versión recuperable.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function restoreVersion(versionId: string) {
    if (!site) return;
    if (!window.confirm('Restaurar esta versión? El sitio volverá a borrador.')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`websites/${site.id}/versions/${versionId}/restore`, { method: 'POST', body: '{}' });
      await load(site.id, null);
      setMessage('Versión restaurada. El sitio quedó en borrador.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function addDomain() {
    if (!site || !domainInput.trim()) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await adminFetch<{ instructions?: string }>(`websites/${site.id}/domains`, {
        method: 'POST',
        body: JSON.stringify({ hostname: domainInput.trim() }),
      });
      setDomainInput('');
      setDomainInfo(result.instructions ?? 'Dominio agregado.');
      await load(site.id, pageId);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyDomain(domainId: string) {
    if (!site) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await adminFetch<{ verified?: boolean; message?: string; note?: string }>(
        `websites/${site.id}/domains/${domainId}/verify`,
        { method: 'POST', body: '{}' },
      );
      setDomainInfo(result.verified ? result.note ?? 'Dominio verificado.' : result.message ?? 'No verificado.');
      await load(site.id, pageId);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function removeDomain(domainId: string) {
    if (!site) return;
    if (!window.confirm('Eliminar este dominio?')) return;
    setBusy(true);
    try {
      await adminFetch(`websites/${site.id}/domains/${domainId}`, { method: 'DELETE' });
      await load(site.id, pageId);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!site) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl">Constructor de sitio web</h1>
        {busy ? <p className="text-sm opacity-60">Cargando…</p> : error ? <p className="notice notice-error">{error}</p> : null}
      </div>
    );
  }

  const currentPage = site.pages.find((page) => page.id === pageId);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brass">Constructor de sitios para cantantes</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">{site.artist.stageName ?? 'Artista'}</h1>
          <p className="mt-1 text-sm opacity-60">
            Estado: {site.status} · slug: /artistas/{site.artist.slug ?? '—'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/sitios" className="btn btn-ghost">
            Volver
          </Link>
          {site.artist.slug ? (
            <a
              href={`/artistas/${site.artist.slug}`}
              target="_blank"
              rel="noreferrer noopener"
              className="btn btn-ghost"
            >
              Ver sitio
            </a>
          ) : null}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void saveSections()}>
            {busy ? 'Guardando…' : 'Guardar secciones'}
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void publish()}>
            Publicar
          </button>
        </div>
      </div>

      {message ? <p className="notice notice-ok">{message}</p> : null}
      {error ? <p className="notice notice-error">{error}</p> : null}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink/15 bg-bone p-3">
        <label htmlFor="publishNote" className="text-xs font-semibold uppercase tracking-wide opacity-60">
          Nota de publicación
        </label>
        <input
          id="publishNote"
          value={publishNote}
          onChange={(event) => setPublishNote(event.target.value)}
          className="min-w-[240px] flex-1 rounded border border-ink/20 bg-white px-3 py-1.5 text-sm"
        />
      </div>

      <div className="grid gap-8 xl:grid-cols-[300px_1fr]">
        <aside className="space-y-4">
          <section className="rounded-lg border border-ink/15 bg-bone p-4">
            <h2 className="text-base font-semibold">Páginas</h2>
            <div className="mt-3 space-y-1.5">
              {site.pages.map((page) => (
                <div key={page.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    className={`flex-1 rounded border px-3 py-2 text-left text-sm ${
                      page.id === pageId ? 'border-ink/40 bg-bone-dim' : 'border-ink/15'
                    }`}
                    onClick={() => selectPage(page)}
                  >
                    {page.title} {page.isHome ? '· inicio' : ''}
                    <span className="block text-[0.65rem] opacity-50">/{page.slug}</span>
                  </button>
                  {!page.isHome ? (
                    <button
                      type="button"
                      title="Eliminar página"
                      className="btn btn-ghost px-2 py-1 text-xs"
                      disabled={busy}
                      onClick={() => void deletePage(page)}
                    >
                      ✕
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost mt-3 w-full px-3 py-1.5 text-xs"
              onClick={() => setOpenPages((value) => !value)}
            >
              {openPages ? 'Ocultar ajustes de página' : 'Ajustes de página / nueva página'}
            </button>
            {openPages ? (
              <div className="mt-3 space-y-2 border-t border-ink/10 pt-3">
                {currentPage ? (
                  <>
                    <div className="field">
                      <label htmlFor="pageTitle">Título de la página</label>
                      <input
                        id="pageTitle"
                        value={pageMeta.title}
                        onChange={(event) => setPageMeta((prev) => ({ ...prev, title: event.target.value }))}
                        className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="pageSeoTitle">Título SEO</label>
                      <input
                        id="pageSeoTitle"
                        value={pageMeta.seoTitle}
                        onChange={(event) => setPageMeta((prev) => ({ ...prev, seoTitle: event.target.value }))}
                        className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="pageSeoDesc">Descripción SEO</label>
                      <textarea
                        id="pageSeoDesc"
                        rows={2}
                        value={pageMeta.seoDescription}
                        onChange={(event) => setPageMeta((prev) => ({ ...prev, seoDescription: event.target.value }))}
                        className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                      />
                    </div>
                    <button type="button" className="btn btn-ghost w-full px-3 py-1.5 text-xs" disabled={busy} onClick={() => void savePageMeta()}>
                      Guardar datos de página
                    </button>
                  </>
                ) : null}
                <div className="border-t border-ink/10 pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide opacity-60">Nueva página</p>
                  <input
                    placeholder="slug (ej. gira-2027)"
                    value={newPage.slug}
                    onChange={(event) => setNewPage((prev) => ({ ...prev, slug: event.target.value }))}
                    className="mt-2 w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                  />
                  <input
                    placeholder="Título"
                    value={newPage.title}
                    onChange={(event) => setNewPage((prev) => ({ ...prev, title: event.target.value }))}
                    className="mt-2 w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                  />
                  <button type="button" className="btn btn-ghost mt-2 w-full px-3 py-1.5 text-xs" disabled={busy} onClick={() => void createPage()}>
                    + Crear página
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-lg border border-ink/15 bg-bone p-4">
            <h2 className="text-base font-semibold">Diseño y SEO</h2>
            <p className="mt-1 text-xs opacity-60">Colores, tipografías y metadatos del sitio completo.</p>
            <button
              type="button"
              className="btn btn-ghost mt-3 w-full px-3 py-1.5 text-xs"
              onClick={() => setOpenDesign((value) => !value)}
            >
              {openDesign ? 'Ocultar' : 'Editar tema y SEO'}
            </button>
            {openDesign ? (
              <div className="mt-3 space-y-3 border-t border-ink/10 pt-3">
                {THEME_FIELDS.map((field) => (
                  <div className="field" key={field.key}>
                    <label htmlFor={`theme-${field.key}`}>{field.label}</label>
                    <div className="flex items-center gap-2">
                      {field.type === 'color' ? (
                        <input
                          type="color"
                          aria-label={field.label}
                          value={/^#[0-9a-fA-F]{6}$/.test(theme[field.key] ?? '') ? theme[field.key] : '#000000'}
                          onChange={(event) => setTheme((prev) => ({ ...prev, [field.key]: event.target.value }))}
                          className="h-8 w-10 cursor-pointer rounded border border-ink/20 bg-white"
                        />
                      ) : null}
                      <input
                        id={`theme-${field.key}`}
                        value={theme[field.key] ?? ''}
                        onChange={(event) => setTheme((prev) => ({ ...prev, [field.key]: event.target.value }))}
                        className="w-full rounded border border-ink/20 bg-white px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                ))}
                <div className="border-t border-ink/10 pt-3">
                  {SEO_FIELDS.map((field) => (
                    <div className="field mb-3" key={field.key}>
                      <label htmlFor={`seo-${field.key}`}>{field.label}</label>
                      {field.type === 'textarea' ? (
                        <textarea
                          id={`seo-${field.key}`}
                          rows={2}
                          value={seo[field.key] ?? ''}
                          onChange={(event) => setSeo((prev) => ({ ...prev, [field.key]: event.target.value }))}
                          className="w-full rounded border border-ink/20 bg-white px-2 py-1 text-xs"
                        />
                      ) : (
                        <input
                          id={`seo-${field.key}`}
                          value={seo[field.key] ?? ''}
                          onChange={(event) => setSeo((prev) => ({ ...prev, [field.key]: event.target.value }))}
                          className="w-full rounded border border-ink/20 bg-white px-2 py-1 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
                <button type="button" className="btn btn-primary w-full px-3 py-1.5 text-xs" disabled={busy} onClick={() => void saveDesign()}>
                  Guardar tema y SEO
                </button>
                <div className="border-t border-ink/10 pt-3">
                  <label htmlFor="templateSelect" className="text-xs font-semibold uppercase tracking-wide opacity-60">
                    Plantilla
                  </label>
                  <select
                    id="templateSelect"
                    value={templateId}
                    onChange={(event) => setTemplateId(event.target.value)}
                    className="mt-2 w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                  >
                    <option value="">Seleccionar plantilla…</option>
                    {site.templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-ghost mt-2 w-full px-3 py-1.5 text-xs"
                    disabled={busy || !templateId}
                    onClick={() => void applyTemplate()}
                  >
                    Aplicar plantilla
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-lg border border-ink/15 bg-bone p-4">
            <h2 className="text-base font-semibold">Dominios</h2>
            <button
              type="button"
              className="btn btn-ghost mt-3 w-full px-3 py-1.5 text-xs"
              onClick={() => setOpenDomains((value) => !value)}
            >
              {openDomains ? 'Ocultar' : `Gestionar (${site.domains.length})`}
            </button>
            {openDomains ? (
              <div className="mt-3 space-y-2 border-t border-ink/10 pt-3">
                {site.domains.length === 0 ? <p className="text-xs opacity-60">Sin dominios personalizados.</p> : null}
                {site.domains.map((domain) => (
                  <div key={domain.id} className="flex flex-wrap items-center gap-2 rounded border border-ink/10 p-2 text-xs">
                    <span className="flex-1 font-medium">{domain.hostname}</span>
                    <span className="opacity-60">{domain.verified ? 'verificado' : 'pendiente'}</span>
                    {!domain.verified ? (
                      <button type="button" className="btn btn-ghost px-2 py-0.5 text-[0.65rem]" disabled={busy} onClick={() => void verifyDomain(domain.id)}>
                        Verificar
                      </button>
                    ) : null}
                    <button type="button" className="btn btn-ghost px-2 py-0.5 text-[0.65rem]" disabled={busy} onClick={() => void removeDomain(domain.id)}>
                      Quitar
                    </button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    placeholder="www.artista.com"
                    value={domainInput}
                    onChange={(event) => setDomainInput(event.target.value)}
                    className="min-w-0 flex-1 rounded border border-ink/20 bg-white px-2 py-1.5 text-xs"
                  />
                  <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" disabled={busy} onClick={() => void addDomain()}>
                    Añadir
                  </button>
                </div>
                {domainInfo ? <p className="text-[0.7rem] leading-relaxed opacity-75">{domainInfo}</p> : null}
              </div>
            ) : null}
          </section>

          <section className="rounded-lg border border-ink/15 bg-bone p-4">
            <h2 className="text-base font-semibold">Versiones publicadas</h2>
            <button
              type="button"
              className="btn btn-ghost mt-3 w-full px-3 py-1.5 text-xs"
              onClick={() => setOpenVersions((value) => !value)}
            >
              {openVersions ? 'Ocultar' : `Historial (${site.versions.length})`}
            </button>
            {openVersions ? (
              <div className="mt-3 space-y-2 border-t border-ink/10 pt-3">
                {site.versions.length === 0 ? <p className="text-xs opacity-60">Aún no hay publicaciones.</p> : null}
                {site.versions.map((version) => (
                  <div key={version.id} className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="flex-1">
                      v{version.version} · {version.note ?? 'Publicación'}
                    </span>
                    <button type="button" className="btn btn-ghost px-2 py-0.5 text-[0.65rem]" disabled={busy} onClick={() => void restoreVersion(version.id)}>
                      Restaurar
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </aside>

        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Contenido de la página: {currentPage?.title ?? '—'}</h2>
              <p className="text-sm opacity-60">Edita las casillas de cada sección. Arrastra con ↑ ↓ o elimina con «Quitar».</p>
            </div>
          </div>

          {drafts.length === 0 ? (
            <p className="rounded border border-dashed border-ink/20 p-6 text-sm opacity-60">
              Esta página no tiene secciones. Añade una desde la lista inferior.
            </p>
          ) : null}

          {drafts.map((draft, index) => {
            const arrayDef = SECTION_ARRAYS[draft.type];
            const fields = SECTION_FIELDS[draft.type] ?? [];
            const items = arrayDef && Array.isArray(draft.content[arrayDef.key])
              ? (draft.content[arrayDef.key] as Array<Record<string, unknown>>)
              : [];
            return (
              <article key={`${draft.id ?? 'new'}-${index}`} className="space-y-4 rounded-xl border border-ink/15 bg-bone p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-ink px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-bone">
                    {index + 1}
                  </span>
                  <select
                    aria-label="Tipo de sección"
                    value={draft.type}
                    onChange={(event) =>
                      updateDraft(index, {
                        type: event.target.value,
                        content: defaultContent(event.target.value, site.artist.stageName),
                      })
                    }
                    className="rounded border border-ink/20 bg-white px-2 py-1 text-sm"
                  >
                    {SECTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {SECTION_LABELS[type] ?? type}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={draft.isVisible}
                      onChange={(event) => updateDraft(index, { isVisible: event.target.checked })}
                    />
                    Visible
                  </label>
                  <span className="flex-1" />
                  <button type="button" className="btn btn-ghost px-2 py-1 text-xs" disabled={index === 0} onClick={() => moveSection(index, -1)}>
                    ↑
                  </button>
                  <button type="button" className="btn btn-ghost px-2 py-1 text-xs" disabled={index === drafts.length - 1} onClick={() => moveSection(index, 1)}>
                    ↓
                  </button>
                  <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={() => removeSection(index)}>
                    Quitar
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {fields.map((field) => {
                    const value = str(draft.content[field.key]);
                    const isWide = field.type === 'textarea' || field.key === 'body' || field.key === 'subtitle';
                    return (
                      <div className={`field ${isWide ? 'sm:col-span-2' : ''}`} key={field.key}>
                        <label htmlFor={`sec-${index}-${field.key}`}>{field.label}</label>
                        {field.type === 'textarea' ? (
                          <textarea
                            id={`sec-${index}-${field.key}`}
                            rows={field.key === 'body' ? 5 : 2}
                            value={value}
                            onChange={(event) => updateField(index, field.key, event.target.value)}
                            className="w-full rounded border border-ink/20 bg-white px-3 py-1.5 text-sm"
                          />
                        ) : (
                          <input
                            id={`sec-${index}-${field.key}`}
                            value={value}
                            onChange={(event) => updateField(index, field.key, event.target.value)}
                            className="w-full rounded border border-ink/20 bg-white px-3 py-1.5 text-sm"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {arrayDef ? (
                  <div className="space-y-3 border-t border-ink/10 pt-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">{arrayDef.label}</h3>
                      <button
                        type="button"
                        className="btn btn-ghost px-3 py-1 text-xs"
                        onClick={() => addArrayItem(index, arrayDef.key)}
                      >
                        + Añadir
                      </button>
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs opacity-55">Sin elementos. Añade el primero.</p>
                    ) : null}
                    {items.map((item, itemIndex) => (
                      <div key={itemIndex} className="rounded-lg border border-ink/10 bg-white/60 p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold opacity-60">
                            {arrayDef.label} #{itemIndex + 1}
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost px-2 py-0.5 text-[0.65rem]"
                            onClick={() => removeArrayItem(index, arrayDef.key, itemIndex)}
                          >
                            Eliminar
                          </button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {arrayDef.itemFields.map((itemField) => {
                            const value = str(item[itemField.key]);
                            const wide = itemField.type === 'textarea';
                            return (
                              <div className={`field ${wide ? 'sm:col-span-2' : ''}`} key={itemField.key}>
                                <label htmlFor={`item-${index}-${itemIndex}-${itemField.key}`}>{itemField.label}</label>
                                {itemField.type === 'select' ? (
                                  <select
                                    id={`item-${index}-${itemIndex}-${itemField.key}`}
                                    value={value}
                                    onChange={(event) =>
                                      updateArrayItem(index, arrayDef.key, itemIndex, itemField.key, event.target.value)
                                    }
                                    className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                                  >
                                    <option value="">Seleccionar…</option>
                                    {PLATFORM_OPTIONS.map((option) => (
                                      <option key={option.value} value={option.value}>
                                        {option.label}
                                      </option>
                                    ))}
                                  </select>
                                ) : itemField.type === 'textarea' ? (
                                  <textarea
                                    id={`item-${index}-${itemIndex}-${itemField.key}`}
                                    rows={2}
                                    value={value}
                                    onChange={(event) =>
                                      updateArrayItem(index, arrayDef.key, itemIndex, itemField.key, event.target.value)
                                    }
                                    className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                                  />
                                ) : (
                                  <input
                                    id={`item-${index}-${itemIndex}-${itemField.key}`}
                                    value={value}
                                    onChange={(event) =>
                                      updateArrayItem(index, arrayDef.key, itemIndex, itemField.key, event.target.value)
                                    }
                                    className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-sm"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}

          <div className="rounded-xl border border-ink/15 bg-bone p-5">
            <h3 className="text-sm font-semibold">Añadir sección</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {SECTION_TYPES.map((type) => (
                <button key={type} type="button" className="btn btn-ghost px-3 py-1 text-xs" onClick={() => addSection(type)}>
                  + {SECTION_LABELS[type] ?? type}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export const SERVER_API_URL =
  process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4001';
export const BROWSER_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4001';

export interface RosterArtist {
  id: string;
  slug: string;
  stageName: string;
  shortBio: string | null;
  imageUrl: string | null;
  heroImageUrl: string | null;
  accentColor: string | null;
  city: string | null;
  country: string | null;
  websiteStatus: string | null;
}

export interface Roster {
  organization: { name: string; slug: string; demoMode: boolean };
  artists: RosterArtist[];
}

export interface SiteSection {
  id: string;
  type: string;
  content: Record<string, unknown>;
  style: Record<string, unknown> | null;
  position: number;
}

export interface SitePage {
  slug: string;
  title: string;
  isHome: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  sections: SiteSection[];
}

export interface SiteData {
  organization: {
    name: string;
    slug: string;
    email: string | null;
    phone: string | null;
    brandAccent: string | null;
  };
  artist: {
    slug: string;
    stageName: string;
    shortBio: string | null;
    bio: string | null;
    imageUrl: string | null;
    heroImageUrl: string | null;
    accentColor: string | null;
    city: string | null;
    country: string | null;
    social: Record<string, string | null>;
  };
  website: {
    theme: Record<string, string> | null;
    seo: Record<string, unknown> | null;
    publishedAt: string | null;
  };
  pages: SitePage[];
  upcomingEvents: Array<{
    id: string;
    title: string;
    startsAt: string;
    city: string | null;
    country: string | null;
  }>;
  podcasts: Array<{
    id: string;
    title: string;
    description: string | null;
    status: string;
    createdAt: string;
    episodes: Array<{
      id: string;
      title: string;
      description: string | null;
      audioUrl: string | null;
      publishedAt: string | null;
    }>;
  }>;
  store: Array<{
    id: string;
    sku: string;
    name: string;
    description: string | null;
    type: string;
    price: string;
    currency: string;
    stock: number | null;
    imageUrl: string | null;
  }>;
  demoMode: boolean;
}

export interface TalentCall {
  id: string;
  slug: string;
  title: string;
  description: string;
  requirements: string | null;
  city: string | null;
  country: string | null;
  opensAt: string;
  closesAt: string;
  slots: number | null;
  formConfig: Record<string, unknown> | null;
}

async function getJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const response = await fetch(`${SERVER_API_URL}/v1${path}`, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
    signal: controller.signal,
  }).finally(() => clearTimeout(timeout));;
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`API ${response.status}: ${text.slice(0, 200)}`);
  }
  return (await response.json()) as T;
}

export async function getRoster(): Promise<Roster | null> {
  try {
    return await getJson<Roster>('/public/roster');
  } catch {
    return null;
  }
}

export async function getSite(slug: string): Promise<SiteData | null> {
  try {
    return await getJson<SiteData>(`/public/sites/${encodeURIComponent(slug)}`);
  } catch {
    return null;
  }
}

export async function getTalentCalls(): Promise<TalentCall[]> {
  try {
    return await getJson<TalentCall[]>('/public/talent/calls');
  } catch {
    return [];
  }
}

export function formatDate(value: string | Date | null | undefined, locale = 'es-CO'): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined, locale = 'es-CO'): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function money(value: string | number | null | undefined, currency = 'COP'): string {
  if (value === null || value === undefined || value === '') return '—';
  const amount = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function countryName(code: string | null | undefined): string {
  if (!code) return '—';
  try {
    return new Intl.DisplayNames(['es'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

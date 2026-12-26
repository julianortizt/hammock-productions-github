import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSite } from '@/lib/api';
import { ArtistSection } from '@/components/artist-section';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; page: string }>;
}): Promise<Metadata> {
  const { slug, page } = await params;
  const site = await getSite(slug);
  const found = site?.pages.find((item) => item.slug === page);
  if (!found) return { title: 'Página no encontrada' };
  return {
    title: found.seoTitle ?? found.title,
    description: found.seoDescription ?? undefined,
  };
}

export default async function ArtistCustomPage({
  params,
}: {
  params: Promise<{ slug: string; page: string }>;
}) {
  const { slug, page } = await params;
  const site = await getSite(slug);
  if (!site) notFound();
  const found = site.pages.find((item) => item.slug === page);
  if (!found) notFound();
  const sections = found.sections.filter((section) => !SUBPAGE_SLUGS.has(section.type));
  return (
    <div>
      {sections.length === 0 ? (
        <div className="mx-auto max-w-3xl px-6 py-24">
          <p className="notice">Esta página todavía no tiene secciones publicadas.</p>
        </div>
      ) : null}
      {sections.map((section) => (
        <ArtistSection key={section.id} site={site} section={section} />
      ))}
    </div>
  );
}

const SUBPAGE_SLUGS = new Set(['music', 'events', 'gallery', 'contact']);

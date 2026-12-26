import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSite } from '@/lib/api';
import { ArtistSection } from '@/components/artist-section';
import { findSectionByType } from '@/lib/artist-site';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) return { title: 'Artista no encontrado' };
  const section = findSectionByType(site, 'contact');
  const title = (section?.content?.title as string) ?? 'Contrataciones';
  return {
    title,
    description: (section?.content?.title as string) ?? title,
  };
}

export default async function ContratacionesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();
  const section = findSectionByType(site, 'contact');
  if (!section) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24">
        <p className="notice">Esta sección todavía no tiene contenido publicado.</p>
      </div>
    );
  }
  return <ArtistSection site={site} section={section} />;
}

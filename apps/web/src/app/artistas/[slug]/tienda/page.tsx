import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSite } from '@/lib/api';
import { ArtistStore } from '@/components/artist-store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) return { title: 'Artista no encontrado' };
  return {
    title: 'Tienda',
    description: 'Catálogo de mercancía del artista.',
  };
}

export default async function TiendaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const site = await getSite(slug);
  if (!site) notFound();
  if (!site.store || site.store.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24">
        <p className="notice">Esta sección todavía no tiene contenido publicado.</p>
      </div>
    );
  }
  return <ArtistStore artistSlug={site.artist.slug} products={site.store} />;
}

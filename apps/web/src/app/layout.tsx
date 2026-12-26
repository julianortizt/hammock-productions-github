import './globals.css';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { AnalyticsBeacon } from '@/components/analytics-beacon';

export const metadata: Metadata = {
  title: {
    default: 'Hammock Productions — Representación y desarrollo de artistas',
    template: '%s · Hammock Productions',
  },
  description:
    'Agencia de representación, management y desarrollo de artistas de música popular. Contrataciones, prensa, marketing, derechos y carrera artística.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001'),
  openGraph: {
    title: 'Hammock Productions',
    description: 'Representación y desarrollo de artistas de música popular.',
    type: 'website',
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const headerList = await headers();
  const host = headerList.get('host') ?? '';
  const isArtistSpace =
    (headerList.get('x-hammock-artist-space') === '1') || (host ? host.split(':')[0]!.endsWith('.localhost') : false);
  if (isArtistSpace) {
    return (
      <html lang="es">
        <body>{children}</body>
      </html>
    );
  }
  return (
    <html lang="es">
      <body>
        <AnalyticsBeacon />
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const API_URL =
  process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4001';

/** Proxy same-origin hacia el catálogo público de podcasts de la API. */
export async function GET() {
  try {
    const upstream = await fetch(`${API_URL}/v1/public/podcasts`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      return NextResponse.json(
        { message: `La API respondió ${upstream.status} al consultar podcasts.` },
        { status: 502, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    let body = text;
    try {
      const payload: unknown = JSON.parse(text);
      if (
        payload &&
        typeof payload === 'object' &&
        !Array.isArray(payload) &&
        Array.isArray((payload as { podcasts?: unknown }).podcasts)
      ) {
        const record = payload as Record<string, unknown> & { podcasts: Array<{ episodes?: unknown }> };
        const hasList = ['items', 'episodes', 'data'].some((key) => Array.isArray(record[key]));
        if (!hasList) {
          body = JSON.stringify({
            ...record,
            episodes: record.podcasts.flatMap((podcast) =>
              Array.isArray(podcast?.episodes) ? podcast.episodes : [],
            ),
          });
        }
      }
    } catch {
      // Si la API no devolvió JSON, se propaga el cuerpo tal cual.
    }
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { message: `No se pudo contactar la API: ${(error as Error).message}` },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

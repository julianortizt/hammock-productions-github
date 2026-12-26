import { NextResponse } from 'next/server';
import { SERVER_API_URL } from '@/lib/api';

type Context = { params: Promise<{ path: string[] }> };

/**
 * Proxy same-origin para formularios públicos. Evita CORS en subdominios de
 * artistas (cada cantante opera en su propio host) y no expone la API interna.
 */
export async function POST(request: Request, context: Context) {
  const { path } = await context.params;
  const body = await request.text();
  const url = new URL(request.url);
  const target = `${SERVER_API_URL}/v1/public/${path.join('/')}${url.search}`;
  try {
    const upstream = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body,
      cache: 'no-store',
    });
    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { message: `No se pudo contactar la API: ${(error as Error).message}` },
      { status: 502 },
    );
  }
}

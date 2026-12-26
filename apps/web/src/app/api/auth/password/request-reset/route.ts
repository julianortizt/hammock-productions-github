import { NextResponse } from 'next/server';
import { SERVER_API_URL } from '@/lib/api';
import { errorMessage } from '@/lib/client';

/** Proxy same-origin para solicitar el restablecimiento de contraseña. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  try {
    const response = await fetch(`${SERVER_API_URL}/v1/auth/password/request-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        { message: errorMessage(payload, 'No se pudo procesar la solicitud') },
        { status: response.status },
      );
    }
    return NextResponse.json({ accepted: true });
  } catch (error) {
    return NextResponse.json({ message: `No se pudo contactar la API: ${(error as Error).message}` }, { status: 502 });
  }
}

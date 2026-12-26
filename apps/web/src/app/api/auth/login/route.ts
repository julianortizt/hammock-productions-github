import { NextResponse } from 'next/server';
import { errorMessage } from '@/lib/client';
import { applyTokens, loginRequest } from '@/lib/auth-session';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  try {
    const { response, payload } = await loginRequest(body);
    if (!response.ok) {
      return NextResponse.json({ message: errorMessage(payload, 'Credenciales inválidas') }, { status: response.status });
    }
    if (payload.mfaRequired) {
      return NextResponse.json({ mfaRequired: true, message: 'Ingresa el código de tu aplicación de autenticación.' });
    }
    const tokens = payload as { accessToken: string; refreshToken: string; user: unknown };
    return applyTokens(NextResponse.json({ ok: true, user: tokens.user }), tokens);
  } catch (error) {
    return NextResponse.json({ message: (error as Error).message }, { status: 502 });
  }
}

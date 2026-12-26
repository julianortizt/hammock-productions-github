import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SERVER_API_URL } from '@/lib/api';
import { ACCESS_COOKIE, REFRESH_COOKIE, clearTokens } from '@/lib/auth-session';

export async function POST() {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  const accessToken = store.get(ACCESS_COOKIE)?.value;
  if (accessToken && refreshToken) {
    await fetch(`${SERVER_API_URL}/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    }).catch(() => undefined);
  }
  return clearTokens(NextResponse.json({ ok: true }));
}

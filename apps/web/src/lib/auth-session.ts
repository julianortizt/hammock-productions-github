import { NextResponse } from 'next/server';
import { SERVER_API_URL } from '@/lib/api';

export const ACCESS_COOKIE = 'hammock_access';
export const REFRESH_COOKIE = 'hammock_refresh';

const seconds = 60;
const refreshMaxAge = 30 * 24 * 60 * 60;

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export async function loginRequest(body: unknown) {
  const response = await fetch(`${SERVER_API_URL}/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const payload = await response.json().catch(() => ({}));
  return { response, payload: payload as Record<string, unknown> };
}

export async function refreshTokens(refreshToken: string) {
  const response = await fetch(`${SERVER_API_URL}/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  });
  if (!response.ok) return null;
  return (await response.json()) as { accessToken: string; refreshToken: string };
}

export function applyTokens(res: NextResponse, tokens: { accessToken: string; refreshToken: string }) {
  res.cookies.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(15 * 60 + seconds));
  res.cookies.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(refreshMaxAge));
  return res;
}

export function clearTokens(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, '', cookieOptions(0));
  res.cookies.set(REFRESH_COOKIE, '', cookieOptions(0));
  return res;
}

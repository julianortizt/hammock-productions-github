import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SERVER_API_URL } from '@/lib/api';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  applyTokens,
  refreshTokens,
} from '@/lib/auth-session';

type Context = { params: Promise<{ path: string[] }> };

async function forward(
  request: Request,
  path: string[],
  body: ArrayBuffer | null,
  accessToken: string | undefined,
  contentType: string | null,
) {
  const url = new URL(request.url);
  const target = `${SERVER_API_URL}/v1/${path.join('/')}${url.search}`;
  const headers: Record<string, string> = {
    Accept: request.headers.get('accept') ?? 'application/json, */*',
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body && !['GET', 'HEAD'].includes(request.method) && contentType) {
    headers['Content-Type'] = contentType;
  }
  return fetch(target, {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : body ?? undefined,
    cache: 'no-store',
  });
}

async function handler(request: Request, context: Context) {
  const { path } = await context.params;
  const store = await cookies();
  const access = store.get(ACCESS_COOKIE)?.value;
  const refresh = store.get(REFRESH_COOKIE)?.value;
  const method = request.method.toUpperCase();
  const body = ['GET', 'HEAD'].includes(method) ? null : await request.arrayBuffer();
  const contentType = request.headers.get('content-type');

  if (!access && !refresh) {
    return NextResponse.json({ message: 'Sesión no iniciada' }, { status: 401 });
  }

  let upstream = await forward(request, path, body, access, contentType);
  let refreshed: { accessToken: string; refreshToken: string } | null = null;

  if (upstream.status === 401 && refresh) {
    refreshed = await refreshTokens(refresh);
    if (refreshed) {
      upstream = await forward(request, path, body, refreshed.accessToken, contentType);
    }
  }

  const responseHeaders = new Headers();
  const passthrough = ['content-type', 'content-disposition', 'content-length', 'cache-control'];
  for (const key of passthrough) {
    const value = upstream.headers.get(key);
    if (value) responseHeaders.set(key, value);
  }
  if (!responseHeaders.get('cache-control')) responseHeaders.set('Cache-Control', 'no-store');

  const buffer = await upstream.arrayBuffer();
  const response = new NextResponse(buffer, { status: upstream.status, headers: responseHeaders });
  if (refreshed) applyTokens(response, refreshed);
  if (upstream.status === 401) response.cookies.delete(ACCESS_COOKIE);
  return response;
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };

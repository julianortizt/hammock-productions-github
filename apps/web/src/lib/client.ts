export function errorMessage(payload: unknown, fallback = 'No se pudo completar la solicitud'): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join(' ');
  if (typeof message === 'string') return message;
  return fallback;
}

export async function publicPost<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/api/public${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(errorMessage(payload, `Error ${response.status}`));
  return payload as T;
}

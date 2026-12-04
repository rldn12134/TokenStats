'use client';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) }
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!response.ok && !(response.status === 502 && path === '/api/admin/sync')) {
    throw new ApiError(body.message ?? body.error ?? `Request failed (${response.status})`, response.status, body.error);
  }
  return body as T;
}

'use client';

import type { ProjectGroupInfo } from '@/shared/types';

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
    throw new ApiError(body.message ?? body.error ?? `요청 실패 (${response.status})`, response.status, body.error);
  }
  return body as T;
}

export const ICON_TOO_LARGE_MESSAGE = '이미지는 512KB 이하여야 합니다';
export const ICON_UNSUPPORTED_MESSAGE = 'PNG, JPEG, WebP 이미지만 올릴 수 있습니다';

const ICON_ERROR_MESSAGES: Record<number, string> = {
  413: ICON_TOO_LARGE_MESSAGE,
  415: ICON_UNSUPPORTED_MESSAGE
};

/** 프로젝트 대표 이미지를 올린다. 파일 자체를 본문으로 보낸다. */
export async function uploadIcon(slug: string, file: Blob): Promise<{ project: ProjectGroupInfo }> {
  const response = await fetch(`/api/admin/projects/${encodeURIComponent(slug)}/icon`, {
    method: 'PUT',
    headers: { 'content-type': file.type },
    body: file
  });
  const body = (await response.json().catch(() => ({}))) as { project?: ProjectGroupInfo; error?: string; message?: string };
  if (!response.ok) {
    throw new ApiError(
      ICON_ERROR_MESSAGES[response.status] ?? body.message ?? body.error ?? `요청 실패 (${response.status})`,
      response.status,
      body.error
    );
  }
  return body as { project: ProjectGroupInfo };
}

/** 프로젝트 대표 이미지를 지운다. */
export function removeIcon(slug: string): Promise<{ project: ProjectGroupInfo }> {
  return api<{ project: ProjectGroupInfo }>(`/api/admin/projects/${encodeURIComponent(slug)}/icon`, { method: 'DELETE' });
}

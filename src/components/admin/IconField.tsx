'use client';

import { useEffect, useRef, useState } from 'react';
import { ProjectIcon } from '@/components/ProjectIcon';
import { Button } from '@/components/ui/button';
import { ICON_MIME_TYPES, MAX_ICON_BYTES } from '@/shared/projectIcon';
import { ICON_TOO_LARGE_MESSAGE, ICON_UNSUPPORTED_MESSAGE } from './api';

/** 저장할 때 처리할 대표 이미지 변경. */
export type PendingIcon = { kind: 'none' } | { kind: 'file'; file: File } | { kind: 'remove' };


/** 올리기 전에 형식과 크기를 확인한다. 문제가 없으면 null. */
export function validateIconFile(file: { type: string; size: number }): string | null {
  if (!(ICON_MIME_TYPES as readonly string[]).includes(file.type)) return ICON_UNSUPPORTED_MESSAGE;
  if (file.size > MAX_ICON_BYTES) return ICON_TOO_LARGE_MESSAGE;
  return null;
}

const PREVIEW_SIZE = 64;

/** 프로젝트 편집기의 대표 이미지 필드. 실제 업로드는 저장할 때 한다. */
export function IconField({
  name,
  slug,
  iconUpdatedAt,
  pending,
  onChange,
  error
}: {
  name: string;
  slug: string | null;
  iconUpdatedAt: string | null;
  pending: PendingIcon;
  onChange: (next: PendingIcon) => void;
  error?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const file = pending.kind === 'file' ? pending.file : null;

  // 고른 파일의 미리보기 주소는 파일이 바뀌거나 사라질 때 해제한다.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    // 같은 파일을 다시 골라도 change가 일어나도록 비운다.
    event.target.value = '';
    if (!picked) return;
    const problem = validateIconFile(picked);
    setLocalError(problem);
    if (!problem) onChange({ kind: 'file', file: picked });
  }

  function remove() {
    setLocalError(null);
    // 새로 고른 파일이 있으면 그 선택만 취소하고, 없으면 지금 이미지를 지우도록 표시한다.
    onChange(pending.kind === 'file' || !iconUpdatedAt ? { kind: 'none' } : { kind: 'remove' });
  }

  const hasImage = pending.kind === 'file' || (pending.kind === 'none' && Boolean(iconUpdatedAt));
  const message = localError ?? error ?? null;

  return (
    <div className="flex flex-wrap items-center gap-4">
      {file && previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrl}
          alt="고른 대표 이미지 미리보기"
          width={PREVIEW_SIZE}
          height={PREVIEW_SIZE}
          className="shrink-0 object-cover"
          style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE, borderRadius: PREVIEW_SIZE / 4 }}
        />
      ) : (
        <ProjectIcon
          name={name.trim() || '?'}
          slug={slug ?? ''}
          iconUpdatedAt={pending.kind === 'remove' || !slug ? null : iconUpdatedAt}
          size={PREVIEW_SIZE}
        />
      )}
      <div className="min-w-0 space-y-1.5">
        <div className="text-sm font-medium">대표 이미지</div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            이미지 선택
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={!hasImage}>
            제거
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={pick}
            className="hidden"
            aria-label="대표 이미지 파일"
          />
        </div>
        <p className="text-xs text-faint">
          {pending.kind === 'file'
            ? `${pending.file.name} · 저장하면 올립니다.`
            : pending.kind === 'remove'
              ? '저장하면 이미지를 지웁니다.'
              : 'PNG, JPEG, WebP · 512KB 이하'}
        </p>
        {message && <p className="text-xs text-destructive">{message}</p>}
      </div>
    </div>
  );
}

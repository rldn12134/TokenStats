'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { projectIconUrl } from '@/shared/projectIcon';

type ProjectIconProps = {
  name: string;
  slug: string;
  iconUpdatedAt: string | null;
  size?: number;
  className?: string;
};

/** 프로젝트 대표 이미지. 이미지가 없거나 불러오지 못하면 이름 첫 글자 타일을 보여준다. */
export function ProjectIcon({ name, slug, iconUpdatedAt, size = 48, className }: ProjectIconProps) {
  const url = projectIconUrl(slug, iconUpdatedAt);
  // 실패한 주소를 기억해, 이미지가 바뀌면 다시 시도한다.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const box = { width: size, height: size, borderRadius: size / 4 };

  // 하이드레이션 전에 이미 실패한 이미지는 onError가 불리지 않으므로 직접 확인한다.
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth === 0) setFailedUrl(url);
  }, [url]);

  if (url && url !== failedUrl) {
    return (
      <img
        ref={imageRef}
        data-slot="project-icon"
        src={url}
        alt={`${name} 대표 이미지`}
        width={size}
        height={size}
        className={cn('shrink-0 object-cover', className)}
        style={box}
        onError={() => setFailedUrl(url)}
      />
    );
  }

  return (
    <span
      data-slot="project-icon"
      aria-hidden="true"
      className={cn('inline-flex shrink-0 select-none items-center justify-center font-semibold text-foreground', className)}
      style={{ ...box, fontSize: size * 0.42, background: 'linear-gradient(135deg,var(--icon-tile-from),var(--icon-tile-to))' }}
    >
      {Array.from(name.trim())[0]?.toUpperCase() ?? '?'}
    </span>
  );
}

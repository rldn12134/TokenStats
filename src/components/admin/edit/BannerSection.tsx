'use client';

import { useRouter } from 'next/navigation';
import type { ProjectGroupInfo } from '@/shared/types';
import { BannerBuilder } from '../BannerBuilder';

export function BannerSection({ project, publicBaseUrl }: { project: ProjectGroupInfo; publicBaseUrl: string }) {
  const router = useRouter();
  return <BannerBuilder project={project} publicBaseUrl={publicBaseUrl} onSaved={() => router.refresh()} />;
}

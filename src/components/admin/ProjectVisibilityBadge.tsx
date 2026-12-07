import { EyeOff, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/** 공개 상태 배지. 비공개면 '비공개', 공개지만 홈 목록에서 빠지면 '홈에서 숨김', 그 밖에는 없다. */
export function ProjectVisibilityBadge({ isPublic, listed }: { isPublic: boolean; listed: boolean }) {
  if (!isPublic) {
    return (
      <Badge variant="secondary">
        <Lock />
        비공개
      </Badge>
    );
  }
  if (!listed) {
    return (
      <Badge variant="secondary">
        <EyeOff />
        홈에서 숨김
      </Badge>
    );
  }
  return null;
}

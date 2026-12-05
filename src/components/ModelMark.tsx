import { cn } from '@/lib/utils';
import { modelColor } from '@/shared/modelColors';
import { MODEL_ICON_PATHS } from '@/shared/modelIcons';
import { modelProvider } from '@/shared/modelProviders';

type ModelMarkProps = {
  name: string;
  size?: number;
  className?: string;
};

/** 모델 이름 옆의 표시. 제공사가 있으면 단색 아이콘, 없으면 같은 색의 점이다. 이름은 옆 글자가 전달한다. */
export function ModelMark({ name, size = 12, className }: ModelMarkProps) {
  const provider = modelProvider(name);
  const color = modelColor(name);

  if (provider) {
    return (
      <svg
        aria-hidden="true"
        data-provider={provider.key}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={color}
        fillRule="evenodd"
        className={cn('shrink-0', className)}
        // 저장소에 고정해 둔 경로 마크업만 넣는다(사용자 입력 아님).
        dangerouslySetInnerHTML={{ __html: MODEL_ICON_PATHS[provider.key] }}
      />
    );
  }

  // 점은 아이콘보다 작게 그리되, 여백을 더해 아이콘과 같은 자리를 차지한다.
  const dot = Math.round((size * 2) / 3);
  return (
    <span
      aria-hidden="true"
      data-provider="none"
      className={cn('inline-block shrink-0 rounded-full', className)}
      style={{ width: dot, height: dot, margin: (size - dot) / 2, background: color }}
    />
  );
}

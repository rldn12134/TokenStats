import { cn } from '@/lib/utils';
import { modelCssColor } from '@/shared/modelColors';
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
  const color = modelCssColor(name);

  if (provider) {
    return (
      <svg
        aria-hidden="true"
        data-provider={provider.key}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        style={{ fill: color }}
        fillRule="evenodd"
        className={cn('inline-block shrink-0', className)}
        // 저장소에 고정해 둔 경로 마크업만 넣는다(사용자 입력 아님).
        dangerouslySetInnerHTML={{ __html: MODEL_ICON_PATHS[provider.key] }}
      />
    );
  }

  // 아이콘과 같은 size×size 상자를 차지하고, 점은 그보다 작게 가운데에 그린다.
  const dot = Math.round((size * 2) / 3);
  return (
    <span
      aria-hidden="true"
      data-provider="none"
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <span className="rounded-full" style={{ width: dot, height: dot, background: color }} />
    </span>
  );
}

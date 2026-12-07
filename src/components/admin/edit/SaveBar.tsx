import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** 저장하지 않은 변경이 있을 때 화면 아래에서 올라오는 막대. */
export function SaveBar({
  visible,
  pending,
  error,
  onReset,
  onSave
}: {
  visible: boolean;
  pending: boolean;
  error: string | null;
  onReset: () => void;
  onSave: () => void;
}) {
  return (
    <div
      data-slot="save-bar"
      data-state={visible ? 'open' : 'closed'}
      inert={!visible}
      className={cn(
        'fixed inset-x-0 bottom-4 z-40 mx-auto flex w-[min(40rem,calc(100%-2rem))] items-center gap-2.5 rounded-[14px] border border-line-strong bg-panel-2 py-2.5 pr-2.5 pl-[18px] shadow-2xl transition-[translate,opacity] ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none',
        visible ? 'translate-y-0 opacity-100 duration-250' : 'pointer-events-none translate-y-[calc(100%+2rem)] opacity-0 duration-150'
      )}
    >
      <div className="mr-auto min-w-0 text-[13.5px]">
        <p>저장하지 않은 변경사항이 있습니다</p>
        {error && (
          <p role="alert" className="mt-0.5 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={pending}>
        되돌리기
      </Button>
      <Button type="button" size="sm" onClick={onSave} disabled={pending}>
        {pending ? '저장 중…' : '변경사항 저장'}
      </Button>
    </div>
  );
}

'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Lock } from 'lucide-react';
import { Panel } from '@/components/project/Panel';
import { ProjectDetailView } from '@/components/project/ProjectDetailView';
import { VisibilityEditorContext } from '@/components/project/visibilityEditor';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import type { DetailSection, DetailVisibility } from '@/shared/detailVisibility';
import type { DayDetail, ProjectDetail, ProjectGroupInfo } from '@/shared/types';
import { api } from '../api';
import { beginChange, createSaveTracker, settleChange } from './visibilitySave';

const SAVED_MS = 1500;

/** 토글 하나의 변경. 실패하면 이 값만 되돌린다. */
type Change = { kind: 'isPublic'; value: boolean } | { kind: 'listed'; value: boolean } | { kind: 'section'; section: DetailSection; value: boolean };

type ChangeKey = 'isPublic' | 'listed' | DetailSection;

function keyOf(change: Change): ChangeKey {
  return change.kind === 'section' ? change.section : change.kind;
}

function patchFor(change: Change): Record<string, unknown> {
  if (change.kind === 'section') return { detailVisibility: { [change.section]: change.value } };
  return { [change.kind]: change.value };
}

function SettingRow({
  title,
  description,
  checked,
  disabled = false,
  onCheckedChange
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={cn('flex items-center justify-between gap-4 py-2.5 transition-opacity', disabled && 'opacity-50')}>
      <label htmlFor={id} className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-[12.5px] text-muted-foreground">{description}</span>
      </label>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
    </div>
  );
}

/** 프로젝트 수정 ② 공개 설정. 위에서 페이지 공개 여부를, 아래 실제 세부 페이지 위에서 항목별 공개 여부를 고른다. */
export function VisibilitySettings({
  project,
  detail,
  day,
  date,
  todayKey
}: {
  project: ProjectGroupInfo;
  detail: ProjectDetail;
  day: DayDetail | null;
  date: string;
  todayKey: string;
}) {
  const router = useRouter();
  const [isPublic, setIsPublic] = useState(project.isPublic);
  const [listed, setListed] = useState(project.listed);
  const [visibility, setVisibility] = useState<DetailVisibility>(project.detailVisibility);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 저장 요청은 앞 요청이 끝난 뒤에 보내 서버에 도착하는 순서가 누른 순서와 같게 한다.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const savedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // 실패하면 서버가 마지막으로 확인한 값으로 되돌린다. 같은 토글의 더 새 변경이 남아 있으면 기다린다.
  const tracker = useRef(
    createSaveTracker<ChangeKey>({ ...project.detailVisibility, isPublic: project.isPublic, listed: project.listed })
  );

  useEffect(() => () => clearTimeout(savedTimer.current), []);

  const projectUrl = `/api/admin/projects/${encodeURIComponent(project.slug)}`;

  function apply(change: Change, value: boolean) {
    if (change.kind === 'isPublic') setIsPublic(value);
    else if (change.kind === 'listed') setListed(value);
    else setVisibility((current) => ({ ...current, [change.section]: value }));
  }

  function flashSaved() {
    setSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), SAVED_MS);
  }

  function commit(change: Change) {
    const key = keyOf(change);
    const id = beginChange(tracker.current, key);
    apply(change, change.value);
    setError(null);
    queue.current = queue.current.then(async () => {
      try {
        await api(projectUrl, { method: 'PATCH', body: JSON.stringify(patchFor(change)) });
      } catch (err) {
        const shown = settleChange(tracker.current, key, id, change.value, false);
        if (shown !== null) apply(change, shown);
        setError(err instanceof Error ? err.message : String(err));
        return;
      }
      settleChange(tracker.current, key, id, change.value, true);
      flashSaved();
      // 머리글의 공개 배지를 새 값으로 다시 그린다.
      if (change.kind !== 'section') router.refresh();
    });
  }

  const editor = {
    visibility,
    onToggle: (section: DetailSection) => commit({ kind: 'section', section, value: !visibility[section] })
  };

  return (
    <div data-slot="visibility-settings" className="space-y-4">
      <div>
        <Panel
          title="공개 설정"
          description="토글을 누르면 바로 저장됩니다. 아래 미리보기는 로그아웃한 방문자가 보는 화면입니다."
          right={
            // 글자는 늘 두고 투명도만 바꿔 사라질 때도 페이드되게 한다.
            <span
              data-slot="saved-indicator"
              aria-hidden={!saved}
              className={cn(
                'inline-flex items-center gap-1 text-[12.5px] text-primary-bright transition-opacity duration-250',
                saved ? 'opacity-100' : 'opacity-0'
              )}
            >
              저장됨
              <Check className="size-3.5" aria-hidden />
            </span>
          }
        >
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div>
              <SettingRow
                title="세부 페이지 공개"
                description={`/p/${project.slug} 를 누구나 볼 수 있습니다`}
                checked={isPublic}
                onCheckedChange={(value) => commit({ kind: 'isPublic', value })}
              />
              <SettingRow
                title="홈 목록에 표시"
                description="끄면 링크와 배너로만 볼 수 있습니다"
                checked={listed}
                disabled={!isPublic}
                onCheckedChange={(value) => commit({ kind: 'listed', value })}
              />
            </div>
            <div>
              <SettingRow
                title="비용 표시"
                description="머리말, 하루 상세, 세션 표의 비용 숫자"
                checked={visibility.cost}
                onCheckedChange={(value) => commit({ kind: 'section', section: 'cost', value })}
              />
              <SettingRow
                title="활동 시간 표시"
                description="머리말과 세션 표의 활성 시간"
                checked={visibility.activeTime}
                onCheckedChange={(value) => commit({ kind: 'section', section: 'activeTime', value })}
              />
            </div>
          </div>
        </Panel>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>

      <div className="px-0.5 pt-2">
        <h3 className="text-[15px] font-semibold">세부 페이지 미리보기</h3>
        <p className="mt-0.5 text-[12.5px] text-muted-foreground">각 영역 오른쪽 위의 눈 버튼으로 공개 여부를 정합니다</p>
      </div>

      {!isPublic && (
        <div
          data-slot="private-notice"
          className="flex items-center gap-2 rounded-[10px] border border-line-strong bg-panel-2 px-4 py-2.5 text-[13px] text-muted-foreground"
        >
          <Lock className="size-3.5 shrink-0" aria-hidden />
          세부 페이지가 비공개입니다. 아래 항목 설정은 공개로 바꿀 때 적용됩니다.
        </div>
      )}

      <div data-slot="visibility-preview" className={cn('transition-opacity duration-250', !isPublic && 'opacity-60')}>
        <VisibilityEditorContext.Provider value={editor}>
          {/* 방문자는 공개된 페이지만 볼 수 있으므로 머리말 배지는 항상 공개로 보인다. */}
          <ProjectDetailView
            initial={detail}
            initialDay={day}
            initialDate={date}
            todayKey={todayKey}
            isAdmin={false}
            heroMorphNames={false}
            forcePublicBadge
          />
        </VisibilityEditorContext.Provider>
      </div>
    </div>
  );
}

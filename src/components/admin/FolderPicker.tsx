'use client';

import { useState, type ReactNode } from 'react';
import { Check, Search, X } from 'lucide-react';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { usePrefersReducedMotion } from '@/components/motion/usePrefersReducedMotion';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatTokens } from '@/shared/formatters';
import type { DiscoveredFolder } from '@/shared/types';
import {
  canMoveFrom,
  chipPresence,
  otherProjects,
  projectFolderCounts,
  relativeDay,
  sectionFolders,
  setMove,
  toggleFolder,
  type FolderPickerValue
} from './folderPicker';

export type { FolderPickerValue };

interface FolderPickerProps {
  folders: DiscoveredFolder[];
  value: FolderPickerValue;
  onChange: (value: FolderPickerValue) => void;
  /** 수정 중인 프로젝트의 슬러그. 새 프로젝트면 null. */
  editingSlug: string | null;
  todayKey: string;
  /** 폴더 목록 영역(스크롤되는 부분)에 더할 클래스. */
  listClassName?: string;
  /** 폴더가 하나도 없을 때 보여줄 안내. 없으면 기본 문구. */
  emptyHint?: ReactNode;
}

export function FolderTotal({ tokens }: { tokens: number }) {
  return (
    <p data-slot="folder-total" className="text-sm text-muted-foreground">
      합계 <AnimatedNumber value={tokens} format={formatTokens} className="font-semibold text-foreground" /> 토큰
    </p>
  );
}

function FolderRow({
  folder,
  value,
  onChange,
  editingSlug,
  todayKey,
  counts
}: {
  folder: DiscoveredFolder;
  value: FolderPickerValue;
  onChange: (value: FolderPickerValue) => void;
  editingSlug: string | null;
  todayKey: string;
  counts: Record<string, number>;
}) {
  const selected = value.selected.includes(folder.key);
  const others = otherProjects(folder, editingSlug);
  const showKey = folder.label.toLowerCase() !== folder.key.toLowerCase();

  return (
    <div
      data-slot="folder-row"
      data-selected={selected}
      className={cn(
        'cursor-pointer rounded-[10px] border border-border transition-[background-color,border-color,scale] duration-150 hover:bg-panel-2 has-[>[role=checkbox]:active]:scale-[0.99]',
        selected && 'border-primary/60 bg-primary-soft hover:bg-primary-soft'
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        onClick={() => onChange(toggleFolder(value, folder.key))}
        className="group flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span
          className={cn(
            'grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-line-strong transition-[background-color,border-color] duration-150 group-hover:border-dim',
            selected && 'border-primary bg-primary group-hover:border-primary'
          )}
        >
          <Check
            strokeWidth={3}
            className={cn(
              'size-3 text-primary-foreground transition-[scale] duration-200 ease-[cubic-bezier(0.3,1.5,0.5,1)]',
              selected ? 'scale-100' : 'scale-0'
            )}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">
            {folder.label}
            {showKey && <span className="ml-1.5 text-xs font-normal text-faint">{folder.key}</span>}
          </span>
          <span className="block text-xs text-dim tabular-nums">
            전체 {formatTokens(folder.allTimeTokens)} <span className="mx-1.5 text-line-strong">·</span>
            30일 {formatTokens(folder.last30Tokens)} <span className="mx-1.5 text-line-strong">·</span>
            {relativeDay(folder.lastActiveDate, todayKey)}
          </span>
        </span>
        {others.length > 0 && (
          <span className="flex flex-wrap justify-end gap-1.5">
            {others.map((project) => (
              <Badge key={project.slug} variant="secondary">
                {project.name}
              </Badge>
            ))}
          </span>
        )}
      </button>
      {others.length > 0 && (
        <div
          data-slot="folder-move-options"
          inert={!selected}
          className={cn(
            'grid transition-[grid-template-rows] duration-250 ease-[cubic-bezier(0.2,0.7,0.2,1)]',
            selected ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className="overflow-hidden">
            <div className="mr-3.5 mb-3 ml-[46px] grid gap-2 border-t border-dashed border-primary/25 pt-2.5">
              {others.map((project) => {
                const moving = value.moveFrom.some((m) => m.folder === folder.key && m.from === project.slug);
                const movable = canMoveFrom(value, folder.key, project.slug, counts);
                const onlyFolder = (counts[project.slug] ?? 0) <= 1;
                return (
                  <div key={project.slug} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-dim">
                    <span className="min-w-26">
                      <b className="font-semibold text-ink">{project.name}</b>에도 연결됨
                    </span>
                    <span
                      role="radiogroup"
                      aria-label={`${project.name} 처리`}
                      className="inline-flex rounded-lg border border-line-strong bg-panel p-0.5"
                    >
                      <MoveOption
                        checked={!moving}
                        onClick={() => onChange(setMove(value, folder.key, project.slug, false))}
                      >
                        함께 포함
                      </MoveOption>
                      <MoveOption
                        checked={moving}
                        move
                        disabled={!movable}
                        onClick={() => onChange(setMove(value, folder.key, project.slug, true))}
                      >
                        {project.name}에서 옮기기
                      </MoveOption>
                    </span>
                    <span className={cn('w-full pl-[calc(6.5rem+10px)] text-[11.5px]', moving ? 'text-primary-bright' : 'text-faint')}>
                      {!movable
                        ? onlyFolder
                          ? `${project.name}의 유일한 폴더라 옮길 수 없습니다`
                          : `${project.name}에 폴더가 하나는 남아야 해서 옮길 수 없습니다`
                        : moving
                          ? `저장하면 ${project.name}에서 빠집니다`
                          : '두 프로젝트에서 모두 집계됩니다'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MoveOption({
  checked,
  move,
  disabled,
  onClick,
  children
}: {
  checked: boolean;
  move?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-[26px] cursor-pointer rounded-md px-2.5 text-[12.5px] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40',
        checked && (move ? 'bg-primary/20 text-primary-bright shadow-[inset_0_0_0_1px_rgba(47,123,255,0.4)]' : 'bg-panel-2 text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]')
      )}
    >
      {children}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div data-slot="folder-section" className="mt-3.5 first:mt-0.5">
      <div className="mx-0.5 mb-2 flex items-center gap-2 text-xs text-faint after:h-px after:flex-1 after:bg-border">
        {title}
      </div>
      <div className="grid gap-1.5">{children}</div>
    </div>
  );
}

export function FolderPicker({ folders, value, onChange, editingSlug, todayKey, listClassName, emptyHint }: FolderPickerProps) {
  const [query, setQuery] = useState('');
  const reducedMotion = usePrefersReducedMotion();
  const { own, linked } = sectionFolders(folders, query, editingSlug);
  const counts = projectFolderCounts(folders);

  const [rendered, setRendered] = useState(value.selected);
  const signature = JSON.stringify(value.selected);
  const [seen, setSeen] = useState(signature);
  if (seen !== signature) {
    setSeen(signature);
    setRendered(chipPresence(rendered, value.selected, [], reducedMotion));
  }

  const labelOf = (key: string) => folders.find((f) => f.key === key)?.label ?? key;
  const rowProps = { value, onChange, editingSlug, todayKey, counts };
  const trimmed = query.trim();

  return (
    <div data-slot="folder-picker" className="flex min-h-0 flex-col">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs text-dim">폴더</span>
        <span className="text-xs text-faint">여러 개를 고르면 한 프로젝트로 합쳐 집계합니다</span>
      </div>
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="폴더 검색…"
          aria-label="폴더 검색"
          className="pl-9"
        />
      </label>
      {rendered.length > 0 && (
        <ul data-slot="folder-chips" className="mt-2.5 flex flex-wrap gap-1.5">
          {rendered.map((key) => {
            const active = value.selected.includes(key);
            return (
              <li
                key={key}
                data-slot="folder-chip"
                onAnimationEnd={() => {
                  if (!active) setRendered((current) => chipPresence(current, value.selected, [key], false));
                }}
                className={cn(
                  'inline-flex h-[26px] items-center gap-1 rounded-full border border-primary/35 bg-primary-soft pr-1 pl-2.5 text-[12.5px] font-medium text-primary-bright',
                  active ? 'animate-chip-in' : 'animate-chip-out'
                )}
              >
                {labelOf(key)}
                <button
                  type="button"
                  aria-label={`${labelOf(key)} 빼기`}
                  disabled={!active}
                  onClick={() => onChange(toggleFolder(value, key))}
                  className="grid size-5 cursor-pointer place-items-center rounded-full transition-colors outline-none hover:bg-primary/25 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <X className="size-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div data-slot="folder-list" className={cn('mt-3 -mr-1 min-h-0 flex-1 overflow-y-auto pr-1', listClassName)}>
        {folders.length === 0 ? (
          (emptyHint ?? (
            <p className="px-2 py-7 text-center text-sm text-dim">
              아직 동기화된 폴더가 없습니다. 위의 ‘지금 동기화’로 Hub에서 폴더를 불러오세요.
            </p>
          ))
        ) : own.length === 0 && linked.length === 0 ? (
          <p className="px-2 py-7 text-center text-sm text-dim">‘{trimmed}’와 일치하는 폴더가 없습니다</p>
        ) : (
          <>
            {own.length > 0 && (
              <Section title={editingSlug ? '이 프로젝트 · 연결되지 않은 폴더' : '연결되지 않은 폴더'}>
                {own.map((folder) => (
                  <FolderRow key={folder.key} folder={folder} {...rowProps} />
                ))}
              </Section>
            )}
            {linked.length > 0 && (
              <Section title="다른 프로젝트에 연결됨">
                {linked.map((folder) => (
                  <FolderRow key={folder.key} folder={folder} {...rowProps} />
                ))}
              </Section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

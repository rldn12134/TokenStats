'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AccentSwatches } from './AccentSwatches';
import { api } from './api';
import type { ProjectGroupInfo } from '@/shared/types';
import { bannerPreviewPath } from './bannerPreview';
import {
  BANNER_LAYOUTS,
  BANNER_LAYOUT_LABELS,
  BANNER_MODEL_MARKERS,
  BANNER_MODEL_MARKER_LABELS,
  BANNER_SECTIONS,
  BANNER_SECTION_LABELS,
  BANNER_THEMES,
  DEFAULT_BANNER_CONFIG,
  MAX_FOOTER_CHARS,
  MAX_MODELS_LIMIT,
  MAX_WEEKS,
  MIN_WEEKS,
  bannerConfigToQuery,
  normalizeBannerConfig,
  normalizeFooterText,
  type BannerConfig,
  type BannerSection
} from '@/shared/bannerConfig';
import { CURRENCY_CODES, type CurrencyCode, type NumberFormat } from '@/shared/formatters';
import { PERIOD_KEYS, PERIOD_LABELS, type PeriodKey } from '@/shared/types';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

/** 카드형 배너에는 자리가 없어 쓰지 않는 표시 항목. */
const FULL_ONLY_SECTIONS: readonly BannerSection[] = ['modelRank', 'modelTokens'];

const THEME_LABELS: Record<BannerConfig['theme'], string> = {
  dark: '다크',
  light: '라이트',
  auto: '자동 (시스템 설정)'
};

export function BannerBuilder({
  projects,
  slug,
  onSelect,
  onSaved,
  publicBaseUrl
}: {
  projects: ProjectGroupInfo[];
  slug: string | null;
  onSelect: (slug: string) => void;
  onSaved: () => Promise<void> | void;
  publicBaseUrl: string | null;
}) {
  const project = projects.find((p) => p.slug === slug) ?? null;
  const savedConfig = useMemo(() => normalizeBannerConfig(project?.bannerConfig ?? {}), [project]);
  const [config, setConfig] = useState<BannerConfig>(savedConfig);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [origin, setOrigin] = useState(publicBaseUrl ?? '');

  useEffect(() => {
    if (!publicBaseUrl) setOrigin(window.location.origin);
  }, [publicBaseUrl]);

  useEffect(() => setConfig(savedConfig), [savedConfig]);

  const isCard = config.layout === 'card';
  const query = bannerConfigToQuery(config, savedConfig);
  const previewSlug = project?.slug ?? null;
  const previewIconStamp = project?.iconUpdatedAt ?? null;
  const [previewFor, setPreviewFor] = useState(previewSlug);

  // 프로젝트를 바꾸면 이전 프로젝트의 배너가 남아 보이지 않게 미리보기를 바로 비운다.
  if (previewFor !== previewSlug) {
    setPreviewFor(previewSlug);
    setPreviewSrc(null);
    setPreviewFailed(false);
  }

  useEffect(() => {
    if (!previewSlug) return;
    const timer = setTimeout(() => {
      setPreviewFailed(false);
      setPreviewSrc(bannerPreviewPath(previewSlug, query, Date.now()));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, previewSlug, previewIconStamp, savedConfig]);

  if (!projects.length) {
    return (
      <section data-slot="panel" className="rounded-[14px] border border-border bg-panel px-5 py-4 text-sm text-muted-foreground">
        배너를 만들려면 먼저 프로젝트를 만드세요.
      </section>
    );
  }

  const embedUrl = project ? `${origin}/embed/${project.slug}.svg${query ? `?${query}` : ''}` : '';
  const detailUrl = project ? `${origin}/p/${project.slug}` : '';
  const markdown = project ? `[![${project.name} 토큰 사용량](${embedUrl})](${detailUrl})` : '';
  const html = project
    ? `<a href="${detailUrl}"><img src="${embedUrl.replace(/&/g, '&amp;')}" alt="${project.name.replace(/"/g, '&quot;')} 토큰 사용량" /></a>`
    : '';

  function update<K extends keyof BannerConfig>(key: K, value: BannerConfig[K]) {
    setConfig((current) => ({ ...current, [key]: value }));
  }

  async function copy(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setMessage(`${label}을(를) 클립보드에 복사했습니다.`);
  }

  async function saveDefaults() {
    if (!project) return;
    try {
      await api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, {
        method: 'PATCH',
        body: JSON.stringify({ bannerConfig: config })
      });
      setMessage('이 프로젝트의 기본 배너 설정으로 저장했습니다.');
      await onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section data-slot="panel" className="min-w-0 rounded-[14px] border border-border bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-[18px]">
        <h2 className="text-[15px] font-semibold">배너 생성기</h2>
        <Select value={slug ?? undefined} onValueChange={onSelect}>
          <SelectTrigger className="w-auto min-w-40" aria-label="프로젝트 선택">
            <SelectValue placeholder="프로젝트 선택" />
          </SelectTrigger>
          <SelectContent>
            {projects.map((p) => (
              <SelectItem key={p.slug} value={p.slug}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="px-5 pt-4 pb-5">

      {!project ? (
        <p className="text-sm text-muted-foreground">배너를 설정할 프로젝트를 선택하세요.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">배너 모양</span>
                <SegmentedControl
                  aria-label="배너 모양"
                  value={config.layout}
                  options={BANNER_LAYOUTS.map((value) => ({ value, label: BANNER_LAYOUT_LABELS[value] }))}
                  onValueChange={(value) => update('layout', value)}
                />
              </div>
              <div className="text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">모델 표시</span>
                <SegmentedControl
                  aria-label="모델 표시"
                  value={config.modelMarker}
                  options={BANNER_MODEL_MARKERS.map((value) => ({ value, label: BANNER_MODEL_MARKER_LABELS[value] }))}
                  onValueChange={(value) => update('modelMarker', value)}
                />
              </div>
              <div className="col-span-2 text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">강조 색</span>
                <AccentSwatches value={config.accent} onValueChange={(value) => update('accent', value)} />
              </div>
              <div className="col-span-2 text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">테마</span>
                <Select value={config.theme} onValueChange={(value) => update('theme', value as BannerConfig['theme'])}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                  {BANNER_THEMES.map((theme) => (
                    <SelectItem key={theme} value={theme}>
                      {THEME_LABELS[theme]}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">기간</span>
                <Select value={config.period} onValueChange={(value) => update('period', value as PeriodKey)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                  {PERIOD_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {PERIOD_LABELS[key]}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">화폐</span>
                <Select value={config.currency} onValueChange={(value) => update('currency', value as CurrencyCode)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                  {CURRENCY_CODES.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">토큰 표기</span>
                <Select value={config.tokenFormat} onValueChange={(value) => update('tokenFormat', value as NumberFormat)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="compact">요약 (1.2M)</SelectItem>
                    <SelectItem value="full">전체 (1,234,567)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm">
                <span className="mb-1 block text-xs text-muted-foreground">가격 표기</span>
                <Select value={config.costFormat} onValueChange={(value) => update('costFormat', value as NumberFormat)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">전체 ($1,234.50)</SelectItem>
                    <SelectItem value="compact">요약 ($1.2K)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Field label={`표시할 모델 수 (${config.maxModels})`}>
                <input
                  type="range"
                  min={1}
                  max={MAX_MODELS_LIMIT}
                  value={config.maxModels}
                  onChange={(event) => update('maxModels', Number(event.target.value))}
                  className="w-full accent-primary"
                />
              </Field>
              <Field label={`잔디 기간 (${config.weeks}주)`}>
                <input
                  type="range"
                  min={MIN_WEEKS}
                  max={MAX_WEEKS}
                  value={config.weeks}
                  disabled={isCard}
                  onChange={(event) => update('weeks', Number(event.target.value))}
                  className="w-full accent-primary disabled:opacity-50"
                />
              </Field>
              {isCard && (
                <p className="col-span-2 text-xs text-muted-foreground">카드형은 모델을 폭에 맞는 만큼만(최대 3개) 보여줍니다</p>
              )}
              <div className="col-span-2">
                <Field label="하단 문구">
                  <Input
                    type="text"
                    value={config.footerText}
                    placeholder="하단 문구 없음"
                    maxLength={MAX_FOOTER_CHARS}
                    onChange={(event) => update('footerText', event.target.value)}
                    onBlur={(event) => update('footerText', normalizeFooterText(event.target.value) ?? '')}
                  />
                </Field>
                <p className="mt-1 text-xs text-muted-foreground">비우면 하단 문구를 숨깁니다</p>
              </div>
            </div>

            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-xs text-muted-foreground">표시 항목</legend>
              {BANNER_SECTIONS.map((section) => {
                const disabled = isCard && FULL_ONLY_SECTIONS.includes(section);
                return (
                  <label key={section} className={cn('flex items-center gap-2 text-sm', disabled && 'opacity-50')}>
                    <input
                      type="checkbox"
                      checked={config.show[section]}
                      disabled={disabled}
                      onChange={(event) => update('show', { ...config.show, [section]: event.target.checked })}
                      className="accent-primary"
                    />
                    {BANNER_SECTION_LABELS[section]}
                  </label>
                );
              })}
            </fieldset>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                onClick={saveDefaults}
                size="sm"
              >
                기본값으로 저장
              </Button>
              <Button
                type="button"
                onClick={() => setConfig(savedConfig)}
                variant="outline"
                size="sm"
              >
                저장된 값으로 되돌리기
              </Button>
              <Button
                type="button"
                onClick={() => setConfig(DEFAULT_BANNER_CONFIG)}
                variant="outline"
                size="sm"
              >
                초기화
              </Button>
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <div
              className={cn(
                'flex min-h-40 items-center justify-center rounded-[10px] border border-border p-4',
                config.theme === 'light' ? 'bg-white' : 'bg-background'
              )}
            >
              {previewFailed ? (
                <span className="text-sm text-muted-foreground">미리보기를 불러오지 못했습니다</span>
              ) : previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewSrc} alt="배너 미리보기" className="max-w-full" onError={() => setPreviewFailed(true)} />
              ) : (
                <span className="text-sm text-muted-foreground">미리보기 불러오는 중…</span>
              )}
            </div>
            {[
              { label: 'Markdown', value: markdown },
              { label: 'HTML', value: html },
              { label: '이미지 URL', value: embedUrl }
            ].map((snippet) => (
              <div key={snippet.label}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{snippet.label}</span>
                  <Button
                    type="button"
                    onClick={() => copy(snippet.value, snippet.label)}
                    variant="link"
                    size="sm"
                    className="h-auto px-0 py-0 text-xs"
                  >
                    복사
                  </Button>
                </div>
                <code className="block overflow-x-auto rounded-lg border border-border bg-panel-2 p-2 text-xs whitespace-pre">
                  {snippet.value}
                </code>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              저장된 기본값과 다른 설정은 URL 파라미터로 붙습니다. 기본값으로 저장하면 임베드 URL이 짧아집니다.
              배너는 세부 정보가 비공개여도 누구나 볼 수 있습니다.
            </p>
            {message && <p className="text-sm text-muted-foreground">{message}</p>}
          </div>
        </div>
      )}
      </div>
    </section>
  );
}

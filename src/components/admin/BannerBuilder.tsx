'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import type { AdminProject } from './ProjectGroupManager';
import {
  BANNER_SECTIONS,
  BANNER_SECTION_LABELS,
  BANNER_THEMES,
  DEFAULT_BANNER_CONFIG,
  MAX_MODELS_LIMIT,
  MAX_WEEKS,
  MIN_WEEKS,
  bannerConfigToQuery,
  normalizeBannerConfig,
  type BannerConfig
} from '@/shared/bannerConfig';
import { renderBannerSvg } from '@/shared/bannerSvg';
import { CURRENCY_CODES, type CurrencyCode, type NumberFormat } from '@/shared/formatters';
import { PERIOD_KEYS, PERIOD_LABELS, type PeriodKey, type ProjectSummary } from '@/shared/types';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs text-dim">{label}</span>
      {children}
    </label>
  );
}

const THEME_LABELS: Record<BannerConfig['theme'], string> = {
  dark: '다크',
  light: '라이트',
  auto: '자동 (시스템 설정)'
};

const selectClass = 'w-full rounded-md border border-edge bg-canvas px-2 py-1.5 text-sm';

export function BannerBuilder({
  projects,
  slug,
  onSelect,
  onSaved,
  publicBaseUrl
}: {
  projects: AdminProject[];
  slug: string | null;
  onSelect: (slug: string) => void;
  onSaved: () => Promise<void> | void;
  publicBaseUrl: string | null;
}) {
  const project = projects.find((p) => p.slug === slug) ?? null;
  const savedConfig = useMemo(() => normalizeBannerConfig(project?.bannerConfig ?? {}), [project]);
  const [config, setConfig] = useState<BannerConfig>(savedConfig);
  const [summary, setSummary] = useState<ProjectSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [origin, setOrigin] = useState(publicBaseUrl ?? '');

  useEffect(() => {
    if (!publicBaseUrl) setOrigin(window.location.origin);
  }, [publicBaseUrl]);

  useEffect(() => setConfig(savedConfig), [savedConfig]);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    api<ProjectSummary>(`/api/projects/${encodeURIComponent(slug)}?period=${config.period}`)
      .then((data) => !cancelled && setSummary(data))
      .catch((err) => !cancelled && setMessage(String(err)));
    return () => {
      cancelled = true;
    };
  }, [slug, config.period]);

  const previewSrc = useMemo(() => {
    if (!summary || summary.slug !== slug) return null;
    const svg = renderBannerSvg({ ...summary, period: config.period }, config);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [summary, config, slug]);

  if (!projects.length) {
    return (
      <section className="rounded-lg border border-edge bg-panel p-5 text-sm text-dim">
        배너를 만들려면 먼저 프로젝트를 만드세요.
      </section>
    );
  }

  const query = bannerConfigToQuery(config, savedConfig);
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
    <section className="rounded-lg border border-edge bg-panel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">배너 생성기</h2>
        <select value={slug ?? ''} onChange={(event) => onSelect(event.target.value)} className={`${selectClass} w-auto`}>
          <option value="" disabled>
            프로젝트 선택
          </option>
          {projects.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {!project ? (
        <p className="text-sm text-dim">배너를 설정할 프로젝트를 선택하세요.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="테마">
                <select
                  value={config.theme}
                  onChange={(event) => update('theme', event.target.value as BannerConfig['theme'])}
                  className={selectClass}
                >
                  {BANNER_THEMES.map((theme) => (
                    <option key={theme} value={theme}>
                      {THEME_LABELS[theme]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="강조 색">
                <input
                  type="color"
                  value={config.accent}
                  onChange={(event) => update('accent', event.target.value)}
                  className="h-[34px] w-full cursor-pointer rounded-md border border-edge bg-canvas"
                />
              </Field>
              <Field label="기간">
                <select
                  value={config.period}
                  onChange={(event) => update('period', event.target.value as PeriodKey)}
                  className={selectClass}
                >
                  {PERIOD_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {PERIOD_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="화폐">
                <select
                  value={config.currency}
                  onChange={(event) => update('currency', event.target.value as CurrencyCode)}
                  className={selectClass}
                >
                  {CURRENCY_CODES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="토큰 표기">
                <select
                  value={config.tokenFormat}
                  onChange={(event) => update('tokenFormat', event.target.value as NumberFormat)}
                  className={selectClass}
                >
                  <option value="compact">요약 (1.2M)</option>
                  <option value="full">전체 (1,234,567)</option>
                </select>
              </Field>
              <Field label="가격 표기">
                <select
                  value={config.costFormat}
                  onChange={(event) => update('costFormat', event.target.value as NumberFormat)}
                  className={selectClass}
                >
                  <option value="full">전체 ($1,234.50)</option>
                  <option value="compact">요약 ($1.2K)</option>
                </select>
              </Field>
              <Field label={`표시할 모델 수 (${config.maxModels})`}>
                <input
                  type="range"
                  min={1}
                  max={MAX_MODELS_LIMIT}
                  value={config.maxModels}
                  onChange={(event) => update('maxModels', Number(event.target.value))}
                  className="w-full accent-[#39d353]"
                />
              </Field>
              <Field label={`잔디 기간 (${config.weeks}주)`}>
                <input
                  type="range"
                  min={MIN_WEEKS}
                  max={MAX_WEEKS}
                  value={config.weeks}
                  onChange={(event) => update('weeks', Number(event.target.value))}
                  className="w-full accent-[#39d353]"
                />
              </Field>
            </div>

            <fieldset className="space-y-1.5">
              <legend className="mb-1 text-xs text-dim">표시 항목</legend>
              {BANNER_SECTIONS.map((section) => (
                <label key={section} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={config.show[section]}
                    onChange={(event) => update('show', { ...config.show, [section]: event.target.checked })}
                    className="accent-[#39d353]"
                  />
                  {BANNER_SECTION_LABELS[section]}
                </label>
              ))}
            </fieldset>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={saveDefaults}
                className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-black"
              >
                기본값으로 저장
              </button>
              <button
                type="button"
                onClick={() => setConfig(savedConfig)}
                className="rounded-md border border-edge px-3 py-1.5 text-sm"
              >
                저장된 값으로 되돌리기
              </button>
              <button
                type="button"
                onClick={() => setConfig(DEFAULT_BANNER_CONFIG)}
                className="rounded-md border border-edge px-3 py-1.5 text-sm"
              >
                초기화
              </button>
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <div
              className={`flex min-h-40 items-center justify-center rounded-md border border-edge p-4 ${config.theme === 'light' ? 'bg-white' : 'bg-canvas'}`}
            >
              {previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewSrc} alt="배너 미리보기" className="max-w-full" />
              ) : (
                <span className="text-sm text-dim">미리보기 불러오는 중…</span>
              )}
            </div>
            {[
              { label: 'Markdown', value: markdown },
              { label: 'HTML', value: html },
              { label: '이미지 URL', value: embedUrl }
            ].map((snippet) => (
              <div key={snippet.label}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs text-dim">{snippet.label}</span>
                  <button
                    type="button"
                    onClick={() => copy(snippet.value, snippet.label)}
                    className="text-xs text-brand hover:underline"
                  >
                    복사
                  </button>
                </div>
                <code className="block overflow-x-auto rounded-md border border-edge bg-canvas p-2 text-xs whitespace-pre">
                  {snippet.value}
                </code>
              </div>
            ))}
            <p className="text-xs text-dim">
              저장된 기본값과 다른 설정은 URL 파라미터로 붙습니다. 기본값으로 저장하면 임베드 URL이 짧아집니다.
              배너는 세부 정보가 비공개여도 누구나 볼 수 있습니다.
            </p>
            {message && <p className="text-sm text-dim">{message}</p>}
          </div>
        </div>
      )}
    </section>
  );
}

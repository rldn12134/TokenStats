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
        Create a project first to build its banner.
      </section>
    );
  }

  const query = bannerConfigToQuery(config, savedConfig);
  const embedUrl = project ? `${origin}/embed/${project.slug}.svg${query ? `?${query}` : ''}` : '';
  const detailUrl = project ? `${origin}/p/${project.slug}` : '';
  const markdown = project ? `[![${project.name} token usage](${embedUrl})](${detailUrl})` : '';
  const html = project
    ? `<a href="${detailUrl}"><img src="${embedUrl.replace(/&/g, '&amp;')}" alt="${project.name.replace(/"/g, '&quot;')} token usage" /></a>`
    : '';

  function update<K extends keyof BannerConfig>(key: K, value: BannerConfig[K]) {
    setConfig((current) => ({ ...current, [key]: value }));
  }

  async function copy(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setMessage(`${label} copied to clipboard.`);
  }

  async function saveDefaults() {
    if (!project) return;
    try {
      await api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, {
        method: 'PATCH',
        body: JSON.stringify({ bannerConfig: config })
      });
      setMessage('Saved as the default banner for this project.');
      await onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <section className="rounded-lg border border-edge bg-panel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Banner builder</h2>
        <select value={slug ?? ''} onChange={(event) => onSelect(event.target.value)} className={`${selectClass} w-auto`}>
          <option value="" disabled>
            Select a project
          </option>
          {projects.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {!project ? (
        <p className="text-sm text-dim">Select a project to customise its banner.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Theme">
                <select
                  value={config.theme}
                  onChange={(event) => update('theme', event.target.value as BannerConfig['theme'])}
                  className={selectClass}
                >
                  {BANNER_THEMES.map((theme) => (
                    <option key={theme} value={theme}>
                      {theme}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Accent">
                <input
                  type="color"
                  value={config.accent}
                  onChange={(event) => update('accent', event.target.value)}
                  className="h-[34px] w-full cursor-pointer rounded-md border border-edge bg-canvas"
                />
              </Field>
              <Field label="Period">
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
              <Field label="Currency">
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
              <Field label="Token format">
                <select
                  value={config.tokenFormat}
                  onChange={(event) => update('tokenFormat', event.target.value as NumberFormat)}
                  className={selectClass}
                >
                  <option value="compact">Compact (1.2M)</option>
                  <option value="full">Full (1,234,567)</option>
                </select>
              </Field>
              <Field label="Cost format">
                <select
                  value={config.costFormat}
                  onChange={(event) => update('costFormat', event.target.value as NumberFormat)}
                  className={selectClass}
                >
                  <option value="full">Full ($1,234.50)</option>
                  <option value="compact">Compact ($1.2K)</option>
                </select>
              </Field>
              <Field label={`Models shown (${config.maxModels})`}>
                <input
                  type="range"
                  min={1}
                  max={MAX_MODELS_LIMIT}
                  value={config.maxModels}
                  onChange={(event) => update('maxModels', Number(event.target.value))}
                  className="w-full accent-[#39d353]"
                />
              </Field>
              <Field label={`Graph weeks (${config.weeks})`}>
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
              <legend className="mb-1 text-xs text-dim">Show</legend>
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
                Save as default
              </button>
              <button
                type="button"
                onClick={() => setConfig(savedConfig)}
                className="rounded-md border border-edge px-3 py-1.5 text-sm"
              >
                Revert
              </button>
              <button
                type="button"
                onClick={() => setConfig(DEFAULT_BANNER_CONFIG)}
                className="rounded-md border border-edge px-3 py-1.5 text-sm"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <div
              className={`flex min-h-40 items-center justify-center rounded-md border border-edge p-4 ${config.theme === 'light' ? 'bg-white' : 'bg-canvas'}`}
            >
              {previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewSrc} alt="Banner preview" className="max-w-full" />
              ) : (
                <span className="text-sm text-dim">Loading preview…</span>
              )}
            </div>
            {[
              { label: 'Markdown', value: markdown },
              { label: 'HTML', value: html },
              { label: 'Image URL', value: embedUrl }
            ].map((snippet) => (
              <div key={snippet.label}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs text-dim">{snippet.label}</span>
                  <button
                    type="button"
                    onClick={() => copy(snippet.value, snippet.label)}
                    className="text-xs text-brand hover:underline"
                  >
                    Copy
                  </button>
                </div>
                <code className="block overflow-x-auto rounded-md border border-edge bg-canvas p-2 text-xs whitespace-pre">
                  {snippet.value}
                </code>
              </div>
            ))}
            <p className="text-xs text-dim">
              Settings that differ from the saved default are added as URL parameters. Saving makes them the default,
              so the embed URL stays short. Banners are public even when the detail page is private.
            </p>
            {message && <p className="text-sm text-dim">{message}</p>}
          </div>
        </div>
      )}
    </section>
  );
}

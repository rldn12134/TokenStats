import { isCurrencyCode, type CurrencyCode, type NumberFormat } from './formatters';
import { isPeriodKey, type PeriodKey } from './types';

export const BANNER_SECTIONS = ['tokens', 'cost', 'activeTime', 'models', 'modelRank', 'modelTokens', 'graph'] as const;
export type BannerSection = (typeof BANNER_SECTIONS)[number];

export const BANNER_SECTION_LABELS: Record<BannerSection, string> = {
  tokens: 'Total tokens',
  cost: 'Cost',
  activeTime: 'Active time',
  models: 'Models used',
  modelRank: 'Model ranking',
  modelTokens: 'Tokens per model',
  graph: 'Activity graph'
};

export const BANNER_THEMES = ['dark', 'light', 'auto'] as const;
export type BannerTheme = (typeof BANNER_THEMES)[number];

export interface BannerConfig {
  theme: BannerTheme;
  /** `#rrggbb` */
  accent: string;
  period: PeriodKey;
  tokenFormat: NumberFormat;
  costFormat: NumberFormat;
  currency: CurrencyCode;
  maxModels: number;
  weeks: number;
  show: Record<BannerSection, boolean>;
}

export const MAX_MODELS_LIMIT = 10;
export const MIN_WEEKS = 4;
export const MAX_WEEKS = 53;

export const DEFAULT_BANNER_CONFIG: BannerConfig = {
  theme: 'dark',
  accent: '#39d353',
  period: 'allTime',
  tokenFormat: 'compact',
  costFormat: 'full',
  currency: 'USD',
  maxModels: 3,
  weeks: 26,
  show: {
    tokens: true,
    cost: true,
    activeTime: true,
    models: true,
    modelRank: true,
    modelTokens: true,
    graph: true
  }
};

export function normalizeAccent(value: unknown): string | null {
  const raw = String(value ?? '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{6}$/.test(raw)) return `#${raw}`;
  if (/^[0-9a-f]{3}$/.test(raw)) return `#${raw.split('').map((c) => c + c).join('')}`;
  return null;
}

function isNumberFormat(value: unknown): value is NumberFormat {
  return value === 'compact' || value === 'full';
}

function isTheme(value: unknown): value is BannerTheme {
  return typeof value === 'string' && (BANNER_THEMES as readonly string[]).includes(value);
}

function isSection(value: unknown): value is BannerSection {
  return typeof value === 'string' && (BANNER_SECTIONS as readonly string[]).includes(value);
}

function clampInt(value: unknown, min: number, max: number): number | null {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isFinite(num) || String(value ?? '').trim() === '') return null;
  return Math.min(max, Math.max(min, Math.round(num)));
}

/**
 * Merge untrusted partial config (e.g. stored JSON or a request body) onto a
 * base config. Unknown or invalid values are ignored.
 */
export function normalizeBannerConfig(input: unknown, base: BannerConfig = DEFAULT_BANNER_CONFIG): BannerConfig {
  const source = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const show = { ...base.show };
  if (source.show && typeof source.show === 'object') {
    for (const [key, value] of Object.entries(source.show as Record<string, unknown>)) {
      if (isSection(key) && typeof value === 'boolean') show[key] = value;
    }
  }
  return {
    theme: isTheme(source.theme) ? source.theme : base.theme,
    accent: normalizeAccent(source.accent) ?? base.accent,
    period: isPeriodKey(source.period) ? source.period : base.period,
    tokenFormat: isNumberFormat(source.tokenFormat) ? source.tokenFormat : base.tokenFormat,
    costFormat: isNumberFormat(source.costFormat) ? source.costFormat : base.costFormat,
    currency: isCurrencyCode(String(source.currency ?? '').toUpperCase())
      ? (String(source.currency).toUpperCase() as CurrencyCode)
      : base.currency,
    maxModels: clampInt(source.maxModels, 1, MAX_MODELS_LIMIT) ?? base.maxModels,
    weeks: clampInt(source.weeks, MIN_WEEKS, MAX_WEEKS) ?? base.weeks,
    show
  };
}

function sectionList(value: string | null): BannerSection[] {
  if (!value) return [];
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(isSection);
}

/**
 * Apply URL query overrides:
 * `theme, accent, period, tokens (compact|full), cost (compact|full),
 * currency, maxModels, weeks, show=a,b, hide=a,b`.
 */
export function parseBannerQuery(
  params: URLSearchParams,
  base: BannerConfig = DEFAULT_BANNER_CONFIG
): BannerConfig {
  const partial: Record<string, unknown> = {
    theme: params.get('theme'),
    accent: params.get('accent'),
    period: params.get('period'),
    tokenFormat: params.get('tokens'),
    costFormat: params.get('cost'),
    currency: params.get('currency'),
    maxModels: params.get('maxModels'),
    weeks: params.get('weeks')
  };
  const config = normalizeBannerConfig(partial, base);
  for (const section of sectionList(params.get('show'))) config.show[section] = true;
  for (const section of sectionList(params.get('hide'))) config.show[section] = false;
  return config;
}

/** Build the smallest query string that turns `base` into `config`. */
export function bannerConfigToQuery(config: BannerConfig, base: BannerConfig = DEFAULT_BANNER_CONFIG): string {
  const params = new URLSearchParams();
  if (config.theme !== base.theme) params.set('theme', config.theme);
  if (config.accent !== base.accent) params.set('accent', config.accent.replace(/^#/, ''));
  if (config.period !== base.period) params.set('period', config.period);
  if (config.tokenFormat !== base.tokenFormat) params.set('tokens', config.tokenFormat);
  if (config.costFormat !== base.costFormat) params.set('cost', config.costFormat);
  if (config.currency !== base.currency) params.set('currency', config.currency);
  if (config.maxModels !== base.maxModels) params.set('maxModels', String(config.maxModels));
  if (config.weeks !== base.weeks) params.set('weeks', String(config.weeks));
  const show = BANNER_SECTIONS.filter((s) => config.show[s] && !base.show[s]);
  const hide = BANNER_SECTIONS.filter((s) => !config.show[s] && base.show[s]);
  if (show.length) params.set('show', show.join(','));
  if (hide.length) params.set('hide', hide.join(','));
  return params.toString().replace(/%2C/g, ',');
}

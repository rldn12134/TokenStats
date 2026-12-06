import { BANNER_ACCENT_KEYS, LEGACY_DEFAULT_ACCENT, nearestAccent, type BannerAccent } from './bannerAccents';
import { isCurrencyCode, type CurrencyCode, type NumberFormat } from './formatters';
import { isPeriodKey, type PeriodKey } from './types';

export const BANNER_SECTIONS = ['tokens', 'cost', 'activeTime', 'models', 'modelRank', 'modelTokens', 'graph'] as const;
export type BannerSection = (typeof BANNER_SECTIONS)[number];

export const BANNER_SECTION_LABELS: Record<BannerSection, string> = {
  tokens: '총 토큰',
  cost: '비용',
  activeTime: '활성 시간',
  models: '사용 모델',
  modelRank: '모델 순위',
  modelTokens: '모델별 토큰',
  graph: '활동 그래프 (잔디)'
};

export const BANNER_THEMES = ['dark', 'light', 'auto'] as const;
export type BannerTheme = (typeof BANNER_THEMES)[number];

export const BANNER_LAYOUTS = ['full', 'card'] as const;
export type BannerLayout = (typeof BANNER_LAYOUTS)[number];

export const BANNER_LAYOUT_LABELS: Record<BannerLayout, string> = {
  full: '전체형',
  card: '카드형'
};

export const BANNER_MODEL_MARKERS = ['icon', 'color'] as const;
export type BannerModelMarker = (typeof BANNER_MODEL_MARKERS)[number];

export const BANNER_MODEL_MARKER_LABELS: Record<BannerModelMarker, string> = {
  icon: '로고',
  color: '색'
};

export interface BannerConfig {
  theme: BannerTheme;
  layout: BannerLayout;
  /** 모델 앞에 제공사 로고를 그릴지 색 점을 그릴지. */
  modelMarker: BannerModelMarker;
  accent: BannerAccent;
  period: PeriodKey;
  tokenFormat: NumberFormat;
  costFormat: NumberFormat;
  currency: CurrencyCode;
  maxModels: number;
  weeks: number;
  show: Record<BannerSection, boolean>;
  /** 배너 아래에 넣을 문구. 빈 문자열이면 넣지 않는다. */
  footerText: string;
}

export const MAX_MODELS_LIMIT = 10;
export const MIN_WEEKS = 4;
export const MAX_WEEKS = 53;
export const DEFAULT_FOOTER_TEXT = 'TokenStats (Made By. rldn12134)';
export const MAX_FOOTER_CHARS = 60;

export const DEFAULT_BANNER_CONFIG: BannerConfig = {
  theme: 'dark',
  layout: 'full',
  modelMarker: 'icon',
  accent: 'blue',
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
  },
  footerText: DEFAULT_FOOTER_TEXT
};

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

/** 프리셋 이름을 읽는다. 예전 설정의 HEX 색은 가장 가까운 프리셋으로 바꾼다. */
export function normalizeAccentValue(value: unknown): BannerAccent | null {
  const raw = String(value ?? '').trim().toLowerCase();
  if (isOneOf(BANNER_ACCENT_KEYS, raw)) return raw;
  const digits = raw.replace(/^#/, '');
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(digits)) return null;
  const hex = `#${digits.length === 3 ? digits.replace(/./g, '$&$&') : digits}`;
  return hex === LEGACY_DEFAULT_ACCENT ? 'blue' : nearestAccent(hex);
}

function isNumberFormat(value: unknown): value is NumberFormat {
  return value === 'compact' || value === 'full';
}

function isSection(value: unknown): value is BannerSection {
  return isOneOf(BANNER_SECTIONS, value);
}

function clampInt(value: unknown, min: number, max: number): number | null {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isFinite(num) || String(value ?? '').trim() === '') return null;
  return Math.min(max, Math.max(min, Math.round(num)));
}

const FOOTER_FORBIDDEN = /[\u0000-\u001F\u007F\uFFFE\uFFFF]/g;

/** 하단 문구에서 제어 문자와 앞뒤 공백을 지우고 코드 포인트 기준 60자로 자른다. 문자열이 아니면 null. */
export function normalizeFooterText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(FOOTER_FORBIDDEN, '').trim();
  return Array.from(cleaned).slice(0, MAX_FOOTER_CHARS).join('').trim();
}

/**
 * 신뢰할 수 없는 부분 설정(저장된 JSON, 요청 본문 등)을 기본 설정 위에 합친다.
 * 알 수 없거나 잘못된 값은 무시한다.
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
    theme: isOneOf(BANNER_THEMES, source.theme) ? source.theme : base.theme,
    layout: isOneOf(BANNER_LAYOUTS, source.layout) ? source.layout : base.layout,
    modelMarker: isOneOf(BANNER_MODEL_MARKERS, source.modelMarker) ? source.modelMarker : base.modelMarker,
    accent: normalizeAccentValue(source.accent) ?? base.accent,
    period: isPeriodKey(source.period) ? source.period : base.period,
    tokenFormat: isNumberFormat(source.tokenFormat) ? source.tokenFormat : base.tokenFormat,
    costFormat: isNumberFormat(source.costFormat) ? source.costFormat : base.costFormat,
    currency: isCurrencyCode(String(source.currency ?? '').toUpperCase())
      ? (String(source.currency).toUpperCase() as CurrencyCode)
      : base.currency,
    maxModels: clampInt(source.maxModels, 1, MAX_MODELS_LIMIT) ?? base.maxModels,
    weeks: clampInt(source.weeks, MIN_WEEKS, MAX_WEEKS) ?? base.weeks,
    show,
    footerText: normalizeFooterText(source.footerText) ?? base.footerText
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
 * URL 쿼리로 설정을 덮어쓴다:
 * `theme, layout (full|card), models (icon|color), accent, period, tokens (compact|full), cost (compact|full),
 * currency, maxModels, weeks, show=a,b, hide=a,b, footer (빈 값이면 하단 문구 없음)`.
 */
export function parseBannerQuery(
  params: URLSearchParams,
  base: BannerConfig = DEFAULT_BANNER_CONFIG
): BannerConfig {
  const partial: Record<string, unknown> = {
    theme: params.get('theme'),
    layout: params.get('layout'),
    modelMarker: params.get('models'),
    accent: params.get('accent'),
    period: params.get('period'),
    tokenFormat: params.get('tokens'),
    costFormat: params.get('cost'),
    currency: params.get('currency'),
    maxModels: params.get('maxModels'),
    weeks: params.get('weeks'),
    footerText: params.get('footer')
  };
  const config = normalizeBannerConfig(partial, base);
  for (const section of sectionList(params.get('show'))) config.show[section] = true;
  for (const section of sectionList(params.get('hide'))) config.show[section] = false;
  return config;
}

/** `base`를 `config`로 만드는 가장 짧은 쿼리 문자열을 만든다. */
export function bannerConfigToQuery(config: BannerConfig, base: BannerConfig = DEFAULT_BANNER_CONFIG): string {
  const params = new URLSearchParams();
  if (config.theme !== base.theme) params.set('theme', config.theme);
  if (config.layout !== base.layout) params.set('layout', config.layout);
  if (config.modelMarker !== base.modelMarker) params.set('models', config.modelMarker);
  if (config.accent !== base.accent) params.set('accent', config.accent);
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
  if (config.footerText !== base.footerText) params.set('footer', config.footerText);
  return params.toString().replace(/%2C/g, ',');
}

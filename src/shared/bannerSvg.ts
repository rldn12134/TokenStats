import { renderCardLayout } from './banner/cardLayout';
import { renderFullLayout } from './banner/fullLayout';
import { BANNER_WIDTH, escapeXml, fitText, themedProviders } from './banner/parts';
import { BANNER_FONT_FAMILY, BANNER_THEME_COLORS, bannerStyle } from './banner/theme';
import type { BannerConfig } from './bannerConfig';
import { formatTokens } from './formatters';
import { PERIOD_LABELS, type ProjectSummary } from './types';

export { BANNER_WIDTH, escapeXml };

export interface RenderBannerOptions {
  /** 활동 그래프의 마지막 날짜. 기본값은 일별 데이터의 마지막 날 또는 오늘(UTC). */
  todayKey?: string;
  /** 대표 이미지의 data: 주소. 없으면 이름의 첫 글자 타일을 그린다. */
  iconHref?: string | null;
  /** `iconHref`가 그릴 수 있다고 확인한 이미지인지 여부(기본 false). false면 첫 글자 타일을 아래에 깐다. */
  iconVerified?: boolean;
  /** `<style>` 맨 앞에 넣을 글꼴 규칙(`@font-face`). 없으면 글꼴을 담지 않는다. */
  fontCss?: string;
}

/** 임베드 배너 SVG. `config.layout`에 따라 전체형 또는 카드형으로 그린다. */
export function renderBannerSvg(summary: ProjectSummary, config: BannerConfig, options: RenderBannerOptions = {}): string {
  const todayKey = options.todayKey ?? summary.daily.at(-1)?.date ?? new Date().toISOString().slice(0, 10);
  const render = config.layout === 'card' ? renderCardLayout : renderFullLayout;
  const { height, body } = render(summary, config, todayKey, { href: options.iconHref, verified: options.iconVerified ?? false });
  const providers = themedProviders(
    summary.models.map((model) => model.model),
    config
  );
  // 대체 글자도 너무 길지 않게 이름을 줄인다(화면 글자처럼 말줄임).
  const title = `${fitText(summary.name, 32, Infinity, 16)} — ${formatTokens(summary.tokens, config.tokenFormat)} 토큰 (${PERIOD_LABELS[summary.period]})`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BANNER_WIDTH}" height="${height}" viewBox="0 0 ${BANNER_WIDTH} ${height}" class="tsb" font-family="${BANNER_FONT_FAMILY}" role="img" aria-label="${escapeXml(title)}">` +
    `<title>${escapeXml(title)}</title>` +
    bannerStyle(config.theme, config.accent, providers, options.fontCss) +
    `<rect x="0.5" y="0.5" width="${BANNER_WIDTH - 1}" height="${height - 1}" rx="14" class="bg"/>` +
    body +
    `</svg>`
  );
}

/** 오류·비공개 안내용 작은 SVG. */
export function renderMessageSvg(message: string, theme: 'dark' | 'light' = 'dark'): string {
  const colors = BANNER_THEME_COLORS[theme];
  const height = 60;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BANNER_WIDTH}" height="${height}" viewBox="0 0 ${BANNER_WIDTH} ${height}" role="img" aria-label="${escapeXml(message)}">` +
    `<rect x="0.5" y="0.5" width="${BANNER_WIDTH - 1}" height="${height - 1}" rx="14" fill="${colors.bg}" stroke="${colors.line}"/>` +
    `<text x="${BANNER_WIDTH / 2}" y="${height / 2 + 5}" font-size="13" text-anchor="middle" font-family="${BANNER_FONT_FAMILY}" fill="${colors.muted}">${escapeXml(message)}</text>` +
    `</svg>`
  );
}

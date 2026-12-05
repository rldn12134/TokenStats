import { BANNER_ACCENTS, type BannerAccent } from '../bannerAccents';
import type { BannerTheme } from '../bannerConfig';
import { BANNER_FONT_CSS } from '../bannerFont';
import type { ModelProvider } from '../modelProviders';

export type ThemeName = 'dark' | 'light';

export const BANNER_FONT_FAMILY =
  "Figtree, Pretendard, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";

/** 배너 테마 색. 사이트(검정 패널)와 같은 값이다. */
export const BANNER_THEME_COLORS = {
  dark: {
    bg: '#08090b',
    line: '#1b1e24',
    text: '#f4f6f9',
    muted: '#8d939e',
    faint: '#5f6570',
    track: '#14171c',
    pill: '#0e1014',
    tile: ['#1a1d24', '#0e1014']
  },
  light: {
    bg: '#ffffff',
    line: '#e4e7ec',
    text: '#0b0d12',
    muted: '#5f6570',
    faint: '#8d939e',
    track: '#eef1f5',
    pill: '#f4f6f9',
    tile: ['#eef1f5', '#e2e6ec']
  }
} as const;

/** 설정의 테마에서 기본으로 그릴 테마. `auto`는 어두운 값이 기본이고 밝은 값은 미디어 쿼리로 바꾼다. */
export function baseTheme(theme: BannerTheme): ThemeName {
  return theme === 'light' ? 'light' : 'dark';
}

/** 테마마다 모델 색이 다른 제공사(OpenAI)를 칠하는 클래스 이름. */
export function providerClass(provider: ModelProvider): string {
  return `mp-${provider.key}`;
}

/**
 * 테마에 따라 바뀌는 색을 클래스 규칙으로 만든다.
 * CSS 변수 대신 값을 바로 써서 변수를 모르는 SVG 렌더러에서도 같은 색이 나온다.
 */
function themeRules(name: ThemeName, accent: BannerAccent, providers: readonly ModelProvider[]): string {
  const c = BANNER_THEME_COLORS[name];
  const palette = BANNER_ACCENTS[accent][name];
  // 모델 색 규칙을 맨 앞에 둔다(미디어 쿼리 안에서도 가장 먼저 보이게).
  const providerRules = providers
    .map((p) => `.tsb .${providerClass(p)},.tsb .${providerClass(p)} svg{fill:${p.color[name]}}`)
    .join('');
  return (
    providerRules +
    `.tsb .bg{fill:${c.bg};stroke:${c.line}}` +
    `.tsb .ln{stroke:${c.line}}` +
    `.tsb .tx{fill:${c.text}}` +
    `.tsb .mu{fill:${c.muted}}` +
    `.tsb .fa{fill:${c.faint}}` +
    `.tsb .tr{fill:${c.track}}` +
    `.tsb .pl{fill:${c.pill};stroke:${c.line}}` +
    `.tsb .tk{fill:${palette.token}}` +
    `.tsb .ts0{stop-color:${c.tile[0]}}` +
    `.tsb .ts1{stop-color:${c.tile[1]}}` +
    palette.grass.map((color, level) => `.tsb .g${level}{fill:${color}}`).join('')
  );
}

/** 배너의 `<style>`: 글꼴(data: 주소), 테마 색, `auto`면 밝은 배경용 미디어 쿼리. */
export function bannerStyle(theme: BannerTheme, accent: BannerAccent, providers: readonly ModelProvider[] = []): string {
  let css = BANNER_FONT_CSS + themeRules(baseTheme(theme), accent, providers);
  if (theme === 'auto') {
    css += `@media (prefers-color-scheme: light){${themeRules('light', accent, providers)}}`;
  }
  return `<style>${css}</style>`;
}

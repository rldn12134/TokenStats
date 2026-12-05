import { MAX_FOOTER_CHARS, type BannerConfig } from '../bannerConfig';
import type { ContributionCell } from '../contribution';
import { modelColor } from '../modelColors';
import { modelIconSvg } from '../modelIcons';
import { modelProvider, type ModelProvider } from '../modelProviders';
import { baseTheme, providerClass } from './theme';

export const BANNER_WIDTH = 520;
export const PAD = 22;
export const INNER = BANNER_WIDTH - PAD * 2;

/** XML 문서에 이스케이프해서도 넣을 수 없는 문자. 하나라도 남으면 SVG 전체가 깨진다. */
const XML_FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(XML_FORBIDDEN, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** 소수점 한 자리까지만 남겨 좌표 문자열을 짧게 한다. */
export function num(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** 글자 하나의 폭(em). Figtree와 한글 글꼴의 대략적인 값이다. */
function charWidth(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  const wide =
    (code >= 0x1100 && code <= 0x11ff) || // 한글 자모
    (code >= 0x2e80 && code <= 0xa4cf) || // 한중일 문자, 기호
    (code >= 0xac00 && code <= 0xd7a3) || // 한글 음절
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef) || // 전각 문자
    code >= 0x1f300; // 그림 문자
  if (wide) return 0.92;
  if (char === ' ') return 0.26;
  if (/[0-9]/.test(char)) return 0.58;
  if (/[iljtfr.,:;'|!]/.test(char)) return 0.3;
  if (char === 'W' || char === '@') return 1;
  if (/[mwM%₩]/.test(char)) return 0.86;
  if (/[A-Z]/.test(char)) return 0.66;
  if (/[a-z]/.test(char)) return 0.54;
  if (char === '…') return 0.8;
  return 0.6;
}

/** 글자 폭 추정치(px). 말줄임과 자리 계산에 쓴다. */
export function textWidth(text: string, size: number, weight = 400): number {
  let em = 0;
  for (const char of text) em += charWidth(char);
  return em * size * (weight >= 600 ? 1.04 : 1);
}

/** 글자 수(`maxChars`)와 폭(`maxWidth`)을 모두 넘지 않게 끝을 `…`로 줄인다. */
export function fitText(text: string, maxChars: number, maxWidth: number, size: number, weight = 400): string {
  let chars = Array.from(text);
  if (chars.length <= maxChars && textWidth(text, size, weight) <= maxWidth) return text;
  chars = chars.slice(0, Math.max(1, maxChars - 1));
  while (chars.length > 1 && textWidth(`${chars.join('')}…`, size, weight) > maxWidth) chars.pop();
  return `${chars.join('').trimEnd()}…`;
}

/** 폭에 들어가도록 글자 크기를 줄인다(최소 `min`). */
export function fitFontSize(text: string, size: number, maxWidth: number, weight = 700, min = 12): number {
  const width = textWidth(text, size, weight);
  if (width <= maxWidth) return size;
  return Math.max(min, Math.floor(size * (maxWidth / width) * 10) / 10);
}

export function text(x: number, y: number, size: number, content: string, attrs = ''): string {
  return `<text x="${num(x)}" y="${num(y)}" font-size="${size}"${attrs ? ` ${attrs}` : ''}>${escapeXml(content)}</text>`;
}

/** 오른쪽 아래 하단 문구. 기준선 `baselineY`에 오른쪽 끝을 맞춰 쓴다. */
export function bannerFooter(baselineY: number, content: string): string {
  const fitted = fitText(content, MAX_FOOTER_CHARS, INNER, 9.5, 600);
  return text(BANNER_WIDTH - PAD, baselineY, 9.5, fitted, 'class="fa" font-weight="600" text-anchor="end" data-testid="banner-footer"');
}

export function hLine(y: number): string {
  return `<line x1="${PAD}" x2="${BANNER_WIDTH - PAD}" y1="${num(y)}" y2="${num(y)}" class="ln"/>`;
}

/** 배너에 넣을 대표 이미지. */
export interface TileIcon {
  /** data: 주소. 없으면 첫 글자 타일만 그린다. */
  href?: string | null;
  /** 그릴 수 있다고 확인한 이미지인지 여부. */
  verified?: boolean;
}

/**
 * 대표 이미지 타일. 확인한 이미지는 사이트처럼 둥근 사각형으로 잘라 이미지만 그린다(투명한 부분은 패널이 보인다).
 * 이미지가 없으면 이름의 첫 글자를 테마 타일 그라데이션 위에 쓴다. 확인하지 못한 이미지는 그 타일 위에 얹어,
 * 그리지 못해도 타일이 보이게 한다.
 */
export function projectTile(x: number, y: number, size: number, name: string, icon: TileIcon): string {
  const radius = size / 4;
  const image = icon.href
    ? `<defs><clipPath id="tsb-icon"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}"/></clipPath></defs>` +
      `<image href="${escapeXml(icon.href)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#tsb-icon)"/>`
    : '';
  if (image && icon.verified) return image;
  const letter = Array.from(name.trim())[0]?.toUpperCase() ?? '?';
  return (
    `<defs><linearGradient id="tsb-tile" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="ts0"/><stop offset="1" class="ts1"/></linearGradient></defs>` +
    `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="url(#tsb-tile)" class="ln"/>` +
    text(x + size / 2, y + size / 2 + size * 0.17, Math.round(size * 0.46), letter, 'class="tx" font-weight="700" text-anchor="middle"') +
    image
  );
}

export function periodPillWidth(label: string): number {
  return Math.max(62, Math.ceil(textWidth(label, 11) + 24));
}

/** 오른쪽 끝을 `xRight`에 맞춘 기간 알약. */
export function periodPill(xRight: number, y: number, label: string): string {
  const width = periodPillWidth(label);
  return (
    `<rect x="${num(xRight - width + 0.5)}" y="${y + 0.5}" width="${width - 1}" height="21" rx="10.5" class="pl"/>` +
    text(xRight - width / 2, y + 15, 11, label, 'class="mu" text-anchor="middle"')
  );
}

/** 모델 색. `auto` 테마에서 테마마다 색이 다른 제공사는 클래스로 칠한다. */
export interface ModelPaint {
  color: string;
  className: string | null;
}

export function modelPaint(name: string, config: BannerConfig): ModelPaint {
  const provider = modelProvider(name);
  if (config.theme === 'auto' && provider && provider.color.dark !== provider.color.light) {
    return { color: provider.color.dark, className: providerClass(provider) };
  }
  return { color: modelColor(name, baseTheme(config.theme)), className: null };
}

/** `auto` 테마에서 클래스 규칙이 필요한 제공사 목록. */
export function themedProviders(names: readonly string[], config: BannerConfig): ModelProvider[] {
  if (config.theme !== 'auto') return [];
  const found = new Map<string, ModelProvider>();
  for (const name of names) {
    const provider = modelProvider(name);
    if (provider && provider.color.dark !== provider.color.light) found.set(provider.key, provider);
  }
  return [...found.values()];
}

export function paintAttrs(paint: ModelPaint): string {
  return `fill="${paint.color}"${paint.className ? ` class="${paint.className}"` : ''}`;
}

/** 모델 표시: 로고 모드이고 제공사가 있으면 단색 아이콘, 아니면 같은 색의 점. */
export function modelMarker(name: string, x: number, y: number, size: number, config: BannerConfig): string {
  const paint = modelPaint(name, config);
  const provider = config.modelMarker === 'icon' ? modelProvider(name) : null;
  if (!provider) {
    return `<circle cx="${num(x + size / 2)}" cy="${num(y + size / 2)}" r="${num(size * 0.24)}" ${paintAttrs(paint)}/>`;
  }
  const icon = modelIconSvg(provider.key, x, y, size, paint.color);
  return paint.className ? `<g class="${paint.className}">${icon}</g>` : icon;
}

/** 잔디 칸들. 미래의 날은 그리지 않는다. */
export function grassCells(
  weeks: ContributionCell[][],
  left: number,
  top: number,
  cell: number,
  gap: number,
  /** 칸마다 붙일 속성(예: `data-mini-cell=""`). XML이라 값이 꼭 있어야 한다. */
  cellAttr = ''
): string {
  const step = cell + gap;
  const radius = cell > 10 ? 2.5 : cell > 6 ? 2 : 1.5;
  let out = '';
  weeks.forEach((week, w) => {
    week.forEach((day, d) => {
      if (day.future) return;
      out += `<rect${cellAttr ? ` ${cellAttr}` : ''} x="${num(left + w * step)}" y="${num(top + d * step)}" width="${cell}" height="${cell}" rx="${radius}" class="g${day.level}"/>`;
    });
  });
  return out;
}

/** 잔디 기간 안에서 사용한 날의 수. */
export function activeDays(weeks: ContributionCell[][]): number {
  return weeks.flat().filter((day) => !day.future && day.tokens > 0).length;
}

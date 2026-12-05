/*
 * 배너 SVG에 넣을 Pretendard 부분 글꼴. 배너에 쓰인 글자만 굵기별로 잘라 data: 주소의 `@font-face`로 만든다.
 *
 * 글꼴: Pretendard 1.3.9 (node_modules/pretendard/dist/web/static/woff2)
 * Copyright (c) 2021, Kil Hyung-jin (https://github.com/orioncactus/pretendard),
 * with Reserved Font Name Pretendard.
 * SIL Open Font License 1.1. 라이선스 전문: src/server/banner/PRETENDARD-OFL.txt
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import subsetFont from 'subset-font';

export type BannerFontWeight = 400 | 500 | 600 | 700;

const WEIGHTS: readonly BannerFontWeight[] = [400, 500, 600, 700];

const WEIGHT_FILES: Record<BannerFontWeight, string> = {
  400: 'Pretendard-Regular.woff2',
  500: 'Pretendard-Medium.woff2',
  600: 'Pretendard-SemiBold.woff2',
  700: 'Pretendard-Bold.woff2'
};

const FONT_DIR = 'node_modules/pretendard/dist/web/static/woff2';

const CACHE_LIMIT = 200;

type SubsetFn = (font: Buffer, text: string, options: { targetFormat: 'woff2' }) => Promise<Buffer>;

/** 가장 가까운 굵기. 거리가 같으면 굵은 쪽이다. */
function nearestWeight(raw: string | undefined): BannerFontWeight {
  const value = raw === 'bold' ? 700 : Number(raw);
  if (!raw || !Number.isFinite(value)) return 400;
  let best: BannerFontWeight = 400;
  for (const weight of WEIGHTS) {
    if (Math.abs(weight - value) <= Math.abs(best - value)) best = weight;
  }
  return best;
}

function unescapeXml(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** `<text>`마다 굵기(`font-weight`, 없으면 400)별로 쓰인 글자를 모아 중복 없이 코드 포인트 순으로 정렬한다. */
export function collectBannerGlyphs(svg: string): Map<BannerFontWeight, string> {
  const source = svg.replace(/<title\b[^>]*>[\s\S]*?<\/title>/g, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '');
  const sets = new Map<BannerFontWeight, Set<string>>();
  for (const match of source.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const weight = nearestWeight(/(?:^|\s)font-weight="([^"]*)"/.exec(match[1])?.[1]);
    const text = unescapeXml(match[2].replace(/<[^>]*>/g, ''));
    if (!text) continue;
    const set = sets.get(weight) ?? new Set<string>();
    for (const char of text) set.add(char);
    sets.set(weight, set);
  }
  const glyphs = new Map<BannerFontWeight, string>();
  for (const weight of WEIGHTS) {
    const set = sets.get(weight);
    if (!set || set.size === 0) continue;
    glyphs.set(weight, [...set].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!).join(''));
  }
  return glyphs;
}

/**
 * SVG에 쓰인 글자만 잘라 낸 Pretendard `@font-face` 규칙을 만드는 함수를 돌려준다.
 * 같은 굵기·글자 조합은 캐시(최근 200개)에서 재사용하고, 하나라도 실패하면 빈 문자열이다.
 */
export function createBannerFontCss(
  loadFont: (weight: BannerFontWeight) => Promise<Buffer>,
  subset: SubsetFn = subsetFont
): (svg: string) => Promise<string> {
  const cache = new Map<string, Promise<string>>();

  function fontFace(weight: BannerFontWeight, glyphs: string): Promise<string> {
    const key = `${weight}:${glyphs}`;
    const cached = cache.get(key);
    if (cached) {
      cache.delete(key);
      cache.set(key, cached);
      return cached;
    }
    const promise = (async () => {
      const font = await subset(await loadFont(weight), glyphs, { targetFormat: 'woff2' });
      return `@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');font-weight:${weight}}`;
    })();
    cache.set(key, promise);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    promise.catch(() => {
      if (cache.get(key) === promise) cache.delete(key);
    });
    return promise;
  }

  return async (svg) => {
    try {
      const rules = await Promise.all([...collectBannerGlyphs(svg)].map(([weight, glyphs]) => fontFace(weight, glyphs)));
      return rules.join('');
    } catch (error) {
      console.warn('배너 글꼴을 만들지 못해 글꼴 없이 그립니다:', error);
      return '';
    }
  };
}

const fontFiles = new Map<BannerFontWeight, Promise<Buffer>>();

/** `process.cwd()` 기준 Pretendard 파일을 한 번 읽어 메모리에 둔다(실패하면 다음에 다시 읽는다). */
function loadPretendard(weight: BannerFontWeight): Promise<Buffer> {
  let file = fontFiles.get(weight);
  if (!file) {
    // 빌드 추적이 pretendard 폴더 전체를 끌어오지 않게 막는다. 필요한 파일은 next.config.ts에서 넣는다.
    file = readFile(join(/* turbopackIgnore: true */ process.cwd(), FONT_DIR, WEIGHT_FILES[weight]));
    fontFiles.set(weight, file);
    file.catch(() => fontFiles.delete(weight));
  }
  return file;
}

export const bannerFontCss = createBannerFontCss(loadPretendard);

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
import fontverter from 'fontverter';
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

export interface BannerFontCssOptions {
  /** 동시에 진행할 수 있는 서로 다른 자르기 작업 수. 넘치는 새 작업은 시작하지 않고 글꼴 없이 그린다. */
  maxPending?: number;
}

/**
 * SVG에 쓰인 글자만 잘라 낸 Pretendard `@font-face` 규칙을 만드는 함수를 돌려준다.
 * 같은 굵기·글자 조합은 캐시(최근 200개)에서 재사용하고, 하나라도 실패하면 빈 문자열이다.
 * 진행 중인 작업이 상한(기본 4개)에 차 있으면 캐시에 없는 조합은 자르지 않고 빈 문자열을 돌려준다.
 * 이 거절은 캐시하지 않으므로 작업이 끝난 뒤 같은 요청을 다시 받을 수 있다.
 */
export function createBannerFontCss(
  loadFont: (weight: BannerFontWeight) => Promise<Buffer>,
  subset: SubsetFn = subsetFont,
  { maxPending = 4 }: BannerFontCssOptions = {}
): (svg: string) => Promise<string> {
  const cache = new Map<string, Promise<string>>();
  const pending = new Set<string>();
  const reported = new WeakSet<object>();

  function cached(key: string): Promise<string> | undefined {
    const hit = cache.get(key);
    if (hit) {
      cache.delete(key);
      cache.set(key, hit);
    }
    return hit;
  }

  function start(key: string, weight: BannerFontWeight, glyphs: string): Promise<string> {
    const promise = (async () => {
      const font = await subset(await loadFont(weight), glyphs, { targetFormat: 'woff2' });
      return `@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');font-weight:${weight}}`;
    })();
    pending.add(key);
    cache.set(key, promise);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    promise.then(
      () => pending.delete(key),
      () => {
        pending.delete(key);
        if (cache.get(key) === promise) cache.delete(key);
      }
    );
    return promise;
  }

  return async (svg) => {
    const wanted = [...collectBannerGlyphs(svg)].map(([weight, glyphs]) => ({ key: `${weight}:${glyphs}`, weight, glyphs }));
    const hits = wanted.map(({ key }) => cached(key));
    const misses = hits.filter((hit) => !hit).length;
    if (misses > 0 && pending.size + misses > maxPending) return '';
    try {
      const rules = await Promise.all(wanted.map(({ key, weight, glyphs }, i) => hits[i] ?? start(key, weight, glyphs)));
      return rules.join('');
    } catch (error) {
      // 같은 실패(예: 기억해 둔 글꼴 읽기 실패)는 한 번만 알린다.
      if (!(error instanceof Object) || !reported.has(error)) {
        if (error instanceof Object) reported.add(error);
        console.warn('배너 글꼴을 만들지 못해 글꼴 없이 그립니다:', error);
      }
      return '';
    }
  };
}

const FAILURE_RETRY_MS = 60_000;

/**
 * 굵기별 글꼴을 한 번 읽어 메모리에 둔다.
 * 읽기에 실패하면 그 실패를 60초 동안 기억해 같은 오류로 바로 거절하고, 그 뒤에 다시 읽는다.
 */
export function createFontLoader(
  read: (weight: BannerFontWeight) => Promise<Buffer>,
  { retryMs = FAILURE_RETRY_MS, now = Date.now }: { retryMs?: number; now?: () => number } = {}
): (weight: BannerFontWeight) => Promise<Buffer> {
  const files = new Map<BannerFontWeight, Promise<Buffer>>();
  const failures = new Map<BannerFontWeight, { at: number; file: Promise<Buffer> }>();
  return (weight) => {
    const failure = failures.get(weight);
    if (failure) {
      if (now() - failure.at < retryMs) return failure.file;
      failures.delete(weight);
    }
    let file = files.get(weight);
    if (!file) {
      const loading = read(weight);
      file = loading;
      files.set(weight, loading);
      loading.catch(() => {
        files.delete(weight);
        failures.set(weight, { at: now(), file: loading });
      });
    }
    return file;
  };
}

/**
 * `process.cwd()` 기준 Pretendard woff2를 읽어 TrueType으로 한 번 풀어 둔다.
 * 자를 때마다 woff2를 다시 풀지 않으므로 캐시에 없는 조합을 자르는 비용이 줄어든다.
 */
async function readPretendard(weight: BannerFontWeight): Promise<Buffer> {
  // 빌드 추적이 pretendard 폴더 전체를 끌어오지 않게 막는다. 필요한 파일은 next.config.ts에서 넣는다.
  const woff2 = await readFile(join(/* turbopackIgnore: true */ process.cwd(), FONT_DIR, WEIGHT_FILES[weight]));
  return fontverter.convert(woff2, 'truetype');
}

export const bannerFontCss = createBannerFontCss(createFontLoader(readPretendard));

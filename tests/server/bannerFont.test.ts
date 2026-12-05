import { afterEach, describe, expect, it, vi } from 'vitest';
import { bannerFontCss, collectBannerGlyphs, createBannerFontCss } from '@/server/banner/bannerFont';

describe('배너 글꼴', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('굵기별로 쓰인 글자만 모은다', () => {
    const g = collectBannerGlyphs('<svg><title>무시</title><text font-size="9" font-weight="700">AB&amp;</text><text>가 <tspan class="fa">나</tspan></text><text font-weight="650">C</text></svg>');
    expect(g.get(700)).toBe('&ABC'); // 650 → 가장 가까운 700 (같은 거리면 큰 쪽)
    expect(g.get(400)).toBe(' 가나');
    expect(g.has(500)).toBe(false);
  });

  it('<style> 안의 글자는 모으지 않고 이스케이프를 되돌린다', () => {
    const g = collectBannerGlyphs('<svg><style>.a{fill:#fff}</style><text font-weight="500">&lt;&gt;&quot;&apos;</text></svg>');
    expect(g.get(500)).toBe('"\'<>');
    expect([...g.keys()]).toEqual([500]);
  });

  it('실제 Pretendard에서 잘라 굵기별 @font-face를 만든다', async () => {
    const css = await bannerFontCss('<svg><text font-weight="700">토큰 933M</text><text>비용</text></svg>');
    expect(css.match(/@font-face\{font-family:Pretendard;src:url\(data:font\/woff2;base64,/g)).toHaveLength(2);
    expect(css).toContain('font-weight:700}');
    expect(css).toContain('font-weight:400}');
    expect(css.length).toBeLessThan(20_000);
  });

  it('같은 글자 조합은 동시에 요청해도 한 번만 자른다', async () => {
    const subset = vi.fn(async () => Buffer.from('x'));
    const make = createBannerFontCss(async () => Buffer.from('f'), subset);
    await Promise.all([make('<text>가</text>'), make('<text>가</text>')]);
    expect(subset).toHaveBeenCalledTimes(1);
  });

  it('글꼴을 읽지 못하면 빈 문자열이다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const make = createBannerFontCss(async () => {
      throw new Error('없음');
    });
    await expect(make('<text>가</text>')).resolves.toBe('');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('실패한 결과는 캐시에 남기지 않아 다음 요청에서 다시 자른다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const subset = vi
      .fn<(font: Buffer, text: string) => Promise<Buffer>>()
      .mockRejectedValueOnce(new Error('실패'))
      .mockResolvedValue(Buffer.from('x'));
    const make = createBannerFontCss(async () => Buffer.from('f'), subset);
    await expect(make('<text>가</text>')).resolves.toBe('');
    await expect(make('<text>가</text>')).resolves.toContain('font-weight:400}');
    expect(subset).toHaveBeenCalledTimes(2);
  });

  it('캐시는 최근에 쓴 200개만 남긴다', async () => {
    const subset = vi.fn(async () => Buffer.from('x'));
    const make = createBannerFontCss(async () => Buffer.from('f'), subset);
    await make('<text>0</text>');
    for (let i = 1; i <= 200; i++) {
      await make(`<text>${String.fromCodePoint(0xac00 + i)}</text>`);
      if (i === 100) await make('<text>0</text>'); // 최근에 쓴 것으로 올린다
    }
    subset.mockClear();
    await make('<text>0</text>');
    expect(subset).not.toHaveBeenCalled();
    await make(`<text>${String.fromCodePoint(0xac00 + 1)}</text>`);
    expect(subset).toHaveBeenCalledTimes(1);
  });

  it('글자가 없는 굵기는 건너뛴다', async () => {
    const subset = vi.fn(async () => Buffer.from('x'));
    const make = createBannerFontCss(async () => Buffer.from('f'), subset);
    await expect(make('<svg><text font-weight="600"></text></svg>')).resolves.toBe('');
    expect(subset).not.toHaveBeenCalled();
  });
});

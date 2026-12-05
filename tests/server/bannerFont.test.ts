import { afterEach, describe, expect, it, vi } from 'vitest';
import { bannerFontCss, collectBannerGlyphs, createBannerFontCss, createFontLoader } from '@/server/banner/bannerFont';

function deferred() {
  let resolve!: (value: Buffer) => void;
  const promise = new Promise<Buffer>((r) => (resolve = r));
  return { promise, resolve };
}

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
  describe('동시에 자르는 작업 상한', () => {
    function pendingSubset() {
      const jobs: { text: string; resolve: (value: Buffer) => void }[] = [];
      const subset = vi.fn((_font: Buffer, text: string) => {
        const job = deferred();
        jobs.push({ text, resolve: job.resolve });
        return job.promise;
      });
      return { jobs, subset };
    }

    it('상한을 넘는 새 작업은 시작하지 않고 빈 문자열을 돌려준다', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { jobs, subset } = pendingSubset();
      const make = createBannerFontCss(async () => Buffer.from('f'), subset, { maxPending: 2 });
      const a = make('<text>가</text>');
      const b = make('<text>나</text>');
      await expect(make('<text>다</text>')).resolves.toBe('');
      await vi.waitFor(() => expect(subset).toHaveBeenCalledTimes(2));
      expect(warn).not.toHaveBeenCalled();
      for (const job of jobs) job.resolve(Buffer.from('x'));
      await expect(a).resolves.toContain('font-weight:400}');
      await expect(b).resolves.toContain('font-weight:400}');
    });

    it('여러 굵기가 필요한 요청은 남은 자리가 모자라면 아무 작업도 시작하지 않는다', async () => {
      const { subset } = pendingSubset();
      const make = createBannerFontCss(async () => Buffer.from('f'), subset, { maxPending: 2 });
      void make('<text>가</text>');
      await expect(make('<text font-weight="700">나</text><text>다</text>')).resolves.toBe('');
      await vi.waitFor(() => expect(subset).toHaveBeenCalledTimes(1));
      expect(subset.mock.calls.map((call) => call[1])).toEqual(['가']);
    });

    it('진행 중인 같은 작업에는 상한에서도 합류한다', async () => {
      const { jobs, subset } = pendingSubset();
      const make = createBannerFontCss(async () => Buffer.from('f'), subset, { maxPending: 1 });
      const a = make('<text>가</text>');
      const b = make('<text>가</text>');
      await vi.waitFor(() => expect(jobs).toHaveLength(1));
      jobs[0].resolve(Buffer.from('x'));
      expect(await b).toBe(await a);
      expect(await a).toContain('font-weight:400}');
      expect(subset).toHaveBeenCalledTimes(1);
    });

    it('작업이 끝나면 새 작업을 다시 받는다(거절은 캐시하지 않는다)', async () => {
      const { jobs, subset } = pendingSubset();
      const make = createBannerFontCss(async () => Buffer.from('f'), subset, { maxPending: 1 });
      const a = make('<text>가</text>');
      await expect(make('<text>나</text>')).resolves.toBe('');
      await vi.waitFor(() => expect(jobs).toHaveLength(1));
      jobs[0].resolve(Buffer.from('x'));
      await a;
      const b = make('<text>나</text>');
      await vi.waitFor(() => expect(jobs).toHaveLength(2));
      expect(jobs[1].text).toBe('나');
      jobs[1].resolve(Buffer.from('y'));
      await expect(b).resolves.toContain('font-weight:400}');
    });

    it('상한에 걸려 있어도 캐시에 있는 조합은 바로 돌려준다', async () => {
      const { jobs, subset } = pendingSubset();
      const make = createBannerFontCss(async () => Buffer.from('f'), subset, { maxPending: 1 });
      const a = make('<text>가</text>');
      await vi.waitFor(() => expect(jobs).toHaveLength(1));
      jobs[0].resolve(Buffer.from('x'));
      const cached = await a;
      void make('<text>나</text>');
      await vi.waitFor(() => expect(jobs).toHaveLength(2));
      await expect(make('<text>다</text>')).resolves.toBe('');
      await expect(make('<text>가</text>')).resolves.toBe(cached);
      expect(subset).toHaveBeenCalledTimes(2);
    });

    it('실패한 작업도 끝나면 자리를 비운다', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const subset = vi
        .fn<(font: Buffer, text: string) => Promise<Buffer>>()
        .mockRejectedValueOnce(new Error('실패'))
        .mockResolvedValue(Buffer.from('x'));
      const make = createBannerFontCss(async () => Buffer.from('f'), subset, { maxPending: 1 });
      await expect(make('<text>가</text>')).resolves.toBe('');
      await expect(make('<text>나</text>')).resolves.toContain('font-weight:400}');
    });
  });

  describe('글꼴 파일 읽기', () => {
    it('굵기마다 한 번만 읽어 재사용한다', async () => {
      const read = vi.fn(async (_weight: number) => Buffer.from('ttf'));
      const load = createFontLoader(read);
      await load(400);
      await load(400);
      await load(700);
      expect(read.mock.calls.map((call) => call[0])).toEqual([400, 700]);
    });

    it('읽기에 실패하면 60초 동안 다시 읽지 않고 그 뒤에 다시 시도한다', async () => {
      let now = 1_000;
      const read = vi
        .fn<(weight: number) => Promise<Buffer>>()
        .mockRejectedValueOnce(new Error('없음'))
        .mockResolvedValue(Buffer.from('ttf'));
      const load = createFontLoader(read, { now: () => now });
      await expect(load(400)).rejects.toThrow('없음');
      now += 59_999;
      await expect(load(400)).rejects.toThrow('없음');
      expect(read).toHaveBeenCalledTimes(1);
      now += 1;
      await expect(load(400)).resolves.toEqual(Buffer.from('ttf'));
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('읽기 실패 경고는 실패 구간마다 한 번만 남긴다', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      let now = 0;
      const read = vi.fn(async () => {
        throw new Error('없음');
      });
      const make = createBannerFontCss(createFontLoader(read, { now: () => now }), async () => Buffer.from('x'));
      await expect(make('<text>가</text>')).resolves.toBe('');
      await expect(make('<text>나</text>')).resolves.toBe('');
      await expect(make('<text>다</text>')).resolves.toBe('');
      expect(warn).toHaveBeenCalledTimes(1);
      now = 60_000;
      await expect(make('<text>라</text>')).resolves.toBe('');
      expect(warn).toHaveBeenCalledTimes(2);
      expect(read).toHaveBeenCalledTimes(2);
    });
  });
});

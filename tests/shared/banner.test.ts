import { describe, expect, it } from 'vitest';
import { BANNER_ACCENTS, BANNER_ACCENT_KEYS, nearestAccent } from '@/shared/bannerAccents';
import {
  DEFAULT_BANNER_CONFIG,
  DEFAULT_FOOTER_TEXT,
  bannerConfigToQuery,
  normalizeAccentValue,
  normalizeBannerConfig,
  normalizeFooterText,
  parseBannerQuery
} from '@/shared/bannerConfig';
import { periodPillWidth, textWidth } from '@/shared/banner/parts';
import { escapeXml, renderBannerSvg, renderMessageSvg } from '@/shared/bannerSvg';
import { buildHeatmapGrid } from '@/shared/heatmap';
import type { ProjectSummary } from '@/shared/types';

function summary(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    slug: 'demo',
    name: 'Demo <App>',
    isPublic: true,
    iconUpdatedAt: null,
    period: 'allTime',
    tokens: 1_234_567,
    costUsd: 12.5,
    unpricedTokens: 0,
    activeTimeMs: 90 * 60_000,
    models: [
      { model: 'claude-sonnet-4', tokens: 1_000_000, share: 0.81 },
      { model: 'gpt-5', tokens: 234_567, share: 0.19 }
    ],
    clients: [{ client: 'claude', tokens: 1_234_567, share: 1 }],
    daily: [
      { date: '2026-12-01', tokens: 100, costUsd: 0.1 },
      { date: '2026-12-04', tokens: 400, costUsd: 0.4 }
    ],
    updatedAt: null,
    ...overrides
  };
}

describe('배너 설정', () => {
  it('강조 색을 프리셋 이름으로 정규화한다', () => {
    expect(normalizeAccentValue('red')).toBe('red');
    expect(normalizeAccentValue('FF0000')).toBe('red');
    expect(normalizeAccentValue('#f00')).toBe('red');
    expect(normalizeAccentValue('f00')).toBe('red');
    expect(normalizeAccentValue('39D353')).toBe('blue');
    expect(normalizeAccentValue('zzz')).toBeNull();
    expect(normalizeAccentValue('toString')).toBeNull();
    expect(normalizeAccentValue(undefined)).toBeNull();
  });

  it('기본값은 전체형, 로고, 파랑이다', () => {
    expect(DEFAULT_BANNER_CONFIG).toMatchObject({ layout: 'full', modelMarker: 'icon', accent: 'blue' });
  });

  it('예전 HEX 강조색을 가까운 프리셋으로 바꾸고 예전 기본 초록은 파랑이다', () => {
    expect(parseBannerQuery(new URLSearchParams('accent=39d353')).accent).toBe('blue');
    expect(parseBannerQuery(new URLSearchParams('accent=ff0000')).accent).toBe('red');
    expect(parseBannerQuery(new URLSearchParams('accent=%23f472b6')).accent).toBe('pink');
    expect(parseBannerQuery(new URLSearchParams('accent=purple')).accent).toBe('purple');
    expect(normalizeBannerConfig({ accent: '#39d353' }).accent).toBe('blue');
    expect(parseBannerQuery(new URLSearchParams('accent=zzz')).accent).toBe('blue');
  });

  it('모양과 모델 표시를 쿼리로 바꾸고 모르는 값은 무시한다', () => {
    expect(parseBannerQuery(new URLSearchParams('layout=card&models=color'))).toMatchObject({ layout: 'card', modelMarker: 'color' });
    expect(parseBannerQuery(new URLSearchParams('layout=wide&models=x'))).toMatchObject({ layout: 'full', modelMarker: 'icon' });
  });

  it('새 설정도 최소 쿼리로 왕복한다', () => {
    const config = { ...DEFAULT_BANNER_CONFIG, layout: 'card' as const, modelMarker: 'color' as const, accent: 'teal' as const };
    const query = bannerConfigToQuery(config);
    expect(query).toBe('layout=card&models=color&accent=teal');
    expect(parseBannerQuery(new URLSearchParams(query))).toEqual(config);
  });

  it('저장된 값과 다르면 기본값으로 되돌리는 쿼리도 쓴다', () => {
    const base = normalizeBannerConfig({ layout: 'card', modelMarker: 'color', accent: 'teal' });
    const query = bannerConfigToQuery(DEFAULT_BANNER_CONFIG, base);
    expect(query).toBe('layout=full&models=icon&accent=blue');
    expect(parseBannerQuery(new URLSearchParams(query), base)).toEqual(DEFAULT_BANNER_CONFIG);
  });

  it('기본 설정 위에 쿼리 값을 덮어쓴다', () => {
    const base = normalizeBannerConfig({ currency: 'KRW', show: { graph: false } });
    const config = parseBannerQuery(
      new URLSearchParams('theme=light&accent=0af&period=last30&tokens=full&cost=compact&maxModels=99&show=graph&hide=cost,modelRank,bogus'),
      base
    );
    expect(config.theme).toBe('light');
    expect(config.accent).toBe('sky');
    expect(config.period).toBe('last30');
    expect(config.tokenFormat).toBe('full');
    expect(config.costFormat).toBe('compact');
    expect(config.currency).toBe('KRW');
    expect(config.maxModels).toBe(10);
    expect(config.show.graph).toBe(true);
    expect(config.show.cost).toBe(false);
    expect(config.show.modelRank).toBe(false);
  });

  it('잘못된 값은 무시한다', () => {
    const config = parseBannerQuery(new URLSearchParams('theme=neon&period=year&currency=XYZ&weeks=abc'));
    expect(config).toEqual(DEFAULT_BANNER_CONFIG);
  });

  it('최소 쿼리 문자열로 변환했다가 그대로 복원된다', () => {
    const config = normalizeBannerConfig({ accent: '#ff0000', currency: 'EUR', show: { graph: false } });
    const query = bannerConfigToQuery(config);
    expect(query).toBe('accent=red&currency=EUR&hide=graph');
    expect(parseBannerQuery(new URLSearchParams(query))).toEqual(config);
  });

  it('하단 문구 기본값과 쿼리, 빈 값으로 제거', () => {
    expect(DEFAULT_BANNER_CONFIG.footerText).toBe('TokenStats (Made By. rldn12134)');
    expect(parseBannerQuery(new URLSearchParams('footer=github.com/me')).footerText).toBe('github.com/me');
    expect(parseBannerQuery(new URLSearchParams('footer=')).footerText).toBe('');
    expect(parseBannerQuery(new URLSearchParams('')).footerText).toBe(DEFAULT_FOOTER_TEXT);
  });

  it('하단 문구는 공백·제어 문자를 지우고 60자로 자른다', () => {
    expect(normalizeFooterText('  a\u0007b  ')).toBe('ab');
    expect(normalizeFooterText('가'.repeat(70))).toBe('가'.repeat(60));
    expect(normalizeFooterText('😀'.repeat(61))).toBe('😀'.repeat(60));
    expect(normalizeFooterText(3)).toBeNull();
    expect(normalizeBannerConfig({ footerText: 3 }).footerText).toBe(DEFAULT_FOOTER_TEXT);
  });

  it('하단 문구도 최소 쿼리로 왕복한다', () => {
    const cfg = { ...DEFAULT_BANNER_CONFIG, footerText: 'a, b & c' };
    expect(parseBannerQuery(new URLSearchParams(bannerConfigToQuery(cfg))).footerText).toBe('a, b & c');
    expect(bannerConfigToQuery({ ...DEFAULT_BANNER_CONFIG, footerText: '' })).toBe('footer=');
    expect(bannerConfigToQuery(DEFAULT_BANNER_CONFIG)).toBe('');
  });
});

describe('배너 강조색 프리셋', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it('프리셋은 12개이고 잔디 6단계를 가진다', () => {
    expect(BANNER_ACCENT_KEYS).toHaveLength(12);
    for (const key of BANNER_ACCENT_KEYS) {
      for (const theme of ['dark', 'light'] as const) {
        expect(BANNER_ACCENTS[key][theme].grass).toHaveLength(6);
        expect(BANNER_ACCENTS[key][theme].grass[0]).toBe(theme === 'dark' ? '#12151b' : '#eef1f5');
      }
    }
    expect(BANNER_ACCENTS.blue.dark.grass).toEqual(['#12151b', '#0c2650', '#11408f', '#1a62d4', '#3b8bff', '#9cc8ff']);
    expect(BANNER_ACCENTS.blue.light.grass).toEqual(['#eef1f5', '#cfe0ff', '#9cc0ff', '#5f9bff', '#2f7bff', '#1a56d6']);
    expect(BANNER_ACCENTS.blue.dark.token).toBe('#6aa6ff');
    expect(BANNER_ACCENTS.blue.light.token).toBe('#2f7bff');
  });

  it('키 순서와 라벨, 색이 정해진 값이다', () => {
    expect(BANNER_ACCENT_KEYS.map((key) => `${key} ${BANNER_ACCENTS[key].label} ${BANNER_ACCENTS[key].color}`)).toEqual([
      'blue 파랑 #2f7bff', 'sky 하늘 #38bdf8', 'teal 청록 #2dd4bf', 'green 초록 #3fb950',
      'lime 라임 #a3e635', 'yellow 노랑 #facc15', 'orange 주황 #ff8a3d', 'red 빨강 #f05252',
      'pink 분홍 #f472b6', 'purple 보라 #a78bfa', 'indigo 남색 #6366f1', 'gray 회색 #9ca3af'
    ]);
  });

  it('잔디는 어두운 테마에서 점점 밝아지고 밝은 테마에서 점점 진해진다', () => {
    for (const key of BANNER_ACCENT_KEYS) {
      const dark = BANNER_ACCENTS[key].dark.grass.map(luminance);
      const light = BANNER_ACCENTS[key].light.grass.map(luminance);
      expect(dark, key).toEqual([...dark].sort((a, b) => a - b));
      expect(light, key).toEqual([...light].sort((a, b) => b - a));
    }
  });

  it('밝은 테마 잔디는 이웃 단계끼리 흰 배경에서 구분된다', () => {
    const contrast = (a: string, b: string) => {
      const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    for (const key of BANNER_ACCENT_KEYS) {
      const grass = BANNER_ACCENTS[key].light.grass;
      for (let i = 1; i < grass.length; i += 1) {
        expect(contrast(grass[i], grass[i - 1]), `${key} ${i}`).toBeGreaterThanOrEqual(key === 'blue' ? 1.17 : 1.18);
      }
    }
  });

  it('강조 글자색은 어두운 테마에서 더 밝고 밝은 테마에서 흰 배경 대비 3:1 이상이다', () => {
    for (const key of BANNER_ACCENT_KEYS) {
      const { color, dark, light } = BANNER_ACCENTS[key];
      expect(luminance(dark.token), key).toBeGreaterThan(luminance(color));
      expect(1.05 / (luminance(light.token) + 0.05), key).toBeGreaterThanOrEqual(3);
      expect(luminance(light.token), key).toBeLessThanOrEqual(luminance(color));
    }
  });

  it('임의의 색에서 가장 가까운 프리셋을 고른다', () => {
    for (const key of BANNER_ACCENT_KEYS) expect(nearestAccent(BANNER_ACCENTS[key].color)).toBe(key);
    expect(nearestAccent('#00aaff')).toBe('sky');
  });
});

describe('renderBannerSvg', () => {
  const TODAY = '2026-12-04';
  const base = summary({
    models: [
      { model: 'claude-opus-4', tokens: 1_000_000, share: 0.81 },
      { model: 'local-llm', tokens: 234_567, share: 0.19 }
    ]
  });
  const summaryWith6Models = summary({
    models: [
      { model: 'claude-opus-4', tokens: 600, share: 0.6 },
      { model: 'claude-sonnet-4', tokens: 150, share: 0.15 },
      { model: 'gpt-5', tokens: 100, share: 0.1 },
      { model: 'gemini-2.5-pro', tokens: 80, share: 0.08 },
      { model: 'claude-haiku-4', tokens: 40, share: 0.04 },
      { model: 'local-llm', tokens: 30, share: 0.03 }
    ]
  });
  const empty = { ...base, tokens: 0, costUsd: 0, activeTimeMs: 0, models: [], daily: [] };

  it('전체형은 대표 이미지, 수치, 설정한 개수의 모델, 잔디를 그린다', () => {
    const svg = renderBannerSvg(summaryWith6Models, { ...DEFAULT_BANNER_CONFIG, maxModels: 5 }, { todayKey: TODAY, iconHref: 'data:image/png;base64,AAAA' });
    expect(svg).toContain('href="data:image/png;base64,AAAA"');
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(svg.match(/data-model-row/g)).toHaveLength(5);
    expect(svg).toContain('data-testid="activity-heatmap"');
    expect(svg).not.toContain('@font-face');
    expect(svg).toContain('font-family="Pretendard,');
    expect(svg).toContain('최근 26주 · 2일');
    expect(svg).toContain('>TokenStats (Made By. rldn12134)<');
    expect(svg).not.toMatch(/href="https?:/);
  });

  it('fontCss를 주면 <style> 맨 앞에 그대로 넣는다', () => {
    const svg = renderBannerSvg(summaryWith6Models, DEFAULT_BANNER_CONFIG, { todayKey: TODAY, fontCss: '@font-face{x}' });
    expect(svg).toContain('<style>@font-face{x}');
    expect(svg).toContain('font-family="Pretendard,');
  });

  it('카드형 높이는 문구 있음 247, 없음 226이고 문구를 오른쪽 아래에 쓴다', () => {
    const card = { ...DEFAULT_BANNER_CONFIG, layout: 'card' as const };
    const withFooter = renderBannerSvg(base, card, { todayKey: TODAY });
    expect(withFooter).toContain('height="247"');
    expect(withFooter).toMatch(/<text x="498" y="229"[^>]*data-testid="banner-footer"[^>]*>TokenStats \(Made By\. rldn12134\)</);
    const without = renderBannerSvg(base, { ...card, footerText: '' }, { todayKey: TODAY });
    expect(without).toContain('height="226"');
    expect(without).not.toContain('banner-footer');
  });

  it('전체형 모델 행 간격은 44px이다', () => {
    const svg = renderBannerSvg(summaryWith6Models, { ...DEFAULT_BANNER_CONFIG, maxModels: 3 }, { todayKey: TODAY });
    const ys = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)"[^>]*>#\d</g)].map((m) => Number(m[1]));
    expect(ys[1] - ys[0]).toBe(44);
    expect(ys[2] - ys[1]).toBe(44);
  });

  it('전체형 문구는 마지막 내용 아래 25px 기준선, 패널 끝까지 20px이고 없으면 22px 여백만 남긴다', () => {
    // 잔디·모델 등 구성마다: 문구 있음 높이 - 없음 높이 = 23, 문구 기준선 = 높이 - 20
    for (const show of [{}, { graph: false }, { graph: false, models: false }, { tokens: false, cost: false, activeTime: false, models: false, graph: false }]) {
      const cfg = { ...DEFAULT_BANNER_CONFIG, show: { ...DEFAULT_BANNER_CONFIG.show, ...show } };
      const a = renderBannerSvg(base, cfg, { todayKey: TODAY });
      const b = renderBannerSvg(base, { ...cfg, footerText: '' }, { todayKey: TODAY });
      const h = (s: string) => Number(s.match(/height="([\d.]+)"/)![1]);
      expect(h(a) - h(b)).toBe(23);
      expect(Number(a.match(/y="([\d.]+)"[^>]*data-testid="banner-footer"/)![1])).toBe(h(a) - 20);
    }
  });

  it('전체형에서 모든 항목을 끄면 높이는 문구 있음 91, 없음 68이다', () => {
    const allOff = Object.fromEntries(Object.keys(DEFAULT_BANNER_CONFIG.show).map((key) => [key, false]));
    const cfg = { ...DEFAULT_BANNER_CONFIG, show: { ...DEFAULT_BANNER_CONFIG.show, ...allOff } };
    expect(renderBannerSvg(base, cfg, { todayKey: TODAY })).toContain('height="91"');
    expect(renderBannerSvg(base, { ...cfg, footerText: '' }, { todayKey: TODAY })).toContain('height="68"');
  });

  it('카드형에서 아래 줄을 모두 끄면 가운데 줄 끝을 기준으로 높이를 정한다', () => {
    const middleOnly = { ...DEFAULT_BANNER_CONFIG.show, cost: false, activeTime: false, models: false };
    const h = (s: string) => Number(s.match(/height="([\d.]+)"/)![1]);
    const render = (show: typeof middleOnly, footerText?: string) =>
      renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, layout: 'card', show, ...(footerText === undefined ? {} : { footerText }) }, { todayKey: TODAY });
    // 잔디 있음: 내용 끝 = 64 + 20 + 7 * (8 + 2) - 2 = 152 → 문구 있음 152 + 21 + 18, 없음 152 + 18
    const withGraph = render(middleOnly);
    expect(withGraph).toContain('data-testid="mini-heatmap"');
    expect(withGraph).not.toContain('주요 모델');
    expect(h(withGraph)).toBe(191);
    expect(h(render(middleOnly, ''))).toBe(170);
    // 토큰만: 내용 끝 = 64 + 67 = 131 → 문구 있음 131 + 21 + 18, 없음 131 + 18
    const tokensOnly = { ...middleOnly, graph: false };
    const tokens = render(tokensOnly);
    expect(tokens).not.toContain('mini-heatmap');
    expect(h(tokens)).toBe(170);
    expect(h(render(tokensOnly, ''))).toBe(149);
  });

  it('하단 문구도 이스케이프하고 폭에 맞게 줄인다', () => {
    const svg = renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, footerText: '<b>&' + 'W'.repeat(55) }, { todayKey: TODAY });
    expect(svg).toContain('&lt;b&gt;&amp;');
    expect(svg).toMatch(/banner-footer"[^>]*>[^<]*…</);
  });

  it('로고 모드는 제공사 모델만 아이콘, 색 모드는 모두 색 점이다', () => {
    const icon = renderBannerSvg(base, DEFAULT_BANNER_CONFIG, { todayKey: TODAY });
    expect(icon).toContain('fill="#d97757"');
    expect(icon.match(/viewBox="0 0 24 24"/g)).toHaveLength(1);
    const color = renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, modelMarker: 'color' }, { todayKey: TODAY });
    expect(color).not.toContain('viewBox="0 0 24 24"');
    expect(color).toContain('fill="#d97757"');
  });

  it('대표 이미지가 없으면 첫 글자 타일이다', () => {
    expect(renderBannerSvg({ ...base, name: '토큰 앱' }, DEFAULT_BANNER_CONFIG, { todayKey: TODAY })).toContain('>토<');
    expect(renderBannerSvg({ ...base, name: 'demo' }, { ...DEFAULT_BANNER_CONFIG, layout: 'card' }, { todayKey: TODAY })).toContain('>D<');
  });

  it('카드형은 16주 작은 잔디와 주요 모델을 그리고, 모델이 없으면 대시다', () => {
    const card = renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, layout: 'card' }, { todayKey: TODAY });
    expect(card).toContain('data-testid="mini-heatmap"');
    expect(card.match(/data-mini-cell/g)!.length).toBeLessThanOrEqual(16 * 7);
    expect(card).toContain('>/demo<');
    expect(card).toContain('claude-opus-4');
    expect(card).not.toContain('data-testid="activity-heatmap"');
    const none = renderBannerSvg(empty, { ...DEFAULT_BANNER_CONFIG, layout: 'card' }, { todayKey: TODAY });
    expect(none).toContain('—');
    expect(none).not.toContain('NaN');
  });

  it('사용량 0인 전체형에도 NaN이 없다', () => {
    const svg = renderBannerSvg(empty, DEFAULT_BANNER_CONFIG, { todayKey: TODAY });
    expect(svg).not.toContain('NaN');
    expect(svg).not.toContain('Infinity');
    const zeroShare = renderBannerSvg(
      { ...empty, models: [{ model: 'claude-opus-4', tokens: 0, share: 0 }] },
      DEFAULT_BANNER_CONFIG,
      { todayKey: TODAY }
    );
    expect(zeroShare).not.toContain('NaN');
  });

  it('긴 이름은 말줄임한다', () => {
    const long = { ...base, name: '가'.repeat(60), models: [{ model: 'claude-' + 'x'.repeat(50), tokens: 10, share: 1 }] };
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg(long, { ...DEFAULT_BANNER_CONFIG, layout }, { todayKey: TODAY });
      expect(svg).toContain('…');
      expect(svg).not.toContain('가'.repeat(40));
      expect(svg).not.toContain('x'.repeat(50));
    }
  });

  it('자동 테마는 밝은 배경용 규칙과 OpenAI 진한 회색을 미디어 쿼리에 둔다', () => {
    const svg = renderBannerSvg({ ...base, models: [{ model: 'gpt-5', tokens: 10, share: 1 }] }, { ...DEFAULT_BANNER_CONFIG, theme: 'auto' }, { todayKey: TODAY });
    expect(svg).toMatch(/@media \(prefers-color-scheme: light\)\{[^}]*#3b4049/);
    expect(svg).toContain('#d4d8de');
  });

  it('밝은 테마는 밝은 색만 쓰고 미디어 쿼리가 없다', () => {
    const svg = renderBannerSvg({ ...base, models: [{ model: 'gpt-5', tokens: 10, share: 1 }] }, { ...DEFAULT_BANNER_CONFIG, theme: 'light' }, { todayKey: TODAY });
    expect(svg).not.toContain('@media');
    expect(svg).toContain('#3b4049');
    expect(svg).not.toContain('#d4d8de');
    expect(svg).toContain(BANNER_ACCENTS.blue.light.grass[5]);
  });

  it('보라 강조색은 보라 잔디와 강조 글자색을 쓴다', () => {
    const svg = renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, accent: 'purple' }, { todayKey: TODAY });
    expect(svg).toContain(BANNER_ACCENTS.purple.dark.grass[5]);
    expect(svg).toContain(BANNER_ACCENTS.purple.dark.token);
    expect(svg).not.toContain(BANNER_ACCENTS.blue.dark.grass[5]);
  });

  it('꺼 둔 항목은 두 모양 모두에서 빠진다', () => {
    const config = parseBannerQuery(new URLSearchParams('hide=graph,activeTime,cost,modelRank,modelTokens'));
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg(base, { ...config, layout }, { todayKey: TODAY });
      expect(svg, layout).not.toContain('비용');
      expect(svg, layout).not.toContain('$12.50');
      expect(svg, layout).not.toContain('활성 시간');
      expect(svg, layout).not.toContain('heatmap');
      expect(svg, layout).not.toContain('>#1<');
      expect(svg, layout).not.toContain('1M ·');
    }
    const noModels = renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, layout: 'card', show: { ...DEFAULT_BANNER_CONFIG.show, models: false } }, { todayKey: TODAY });
    expect(noModels).not.toContain('주요 모델');
  });

  it('기본값으로 모든 항목을 표시한다', () => {
    const svg = renderBannerSvg(base, DEFAULT_BANNER_CONFIG, { todayKey: TODAY });
    expect(svg).toContain('data-testid="active-time-stat"');
    expect(svg).toContain('1.2M');
    expect(svg).toContain('$12.50');
    expect(svg).toContain('>#1<');
    expect(svg).toContain('>토큰<');
    expect(svg).toContain('>1시간 30분<');
  });

  it('데이터가 없으면 활성 시간을 표시하지 않는다', () => {
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg({ ...base, activeTimeMs: null }, { ...DEFAULT_BANNER_CONFIG, layout }, { todayKey: TODAY });
      expect(svg).not.toContain('active-time-stat');
    }
  });

  it('카드형 주요 모델은 최대 3개이고 표시할 모델 수를 따른다', () => {
    const card = (maxModels: number) =>
      renderBannerSvg(summaryWith6Models, { ...DEFAULT_BANNER_CONFIG, layout: 'card', maxModels }, { todayKey: TODAY });
    expect(card(10).match(/data-card-model/g)!.length).toBeLessThanOrEqual(3);
    expect(card(1).match(/data-card-model/g)).toHaveLength(1);
  });

  it('선택한 화폐와 전체 토큰 표기를 사용한다', () => {
    const svg = renderBannerSvg(base, normalizeBannerConfig({ currency: 'KRW', tokenFormat: 'full' }), { todayKey: TODAY });
    expect(svg).toContain('₩17,250');
    expect(svg).toContain('1,234,567');
  });

  /** 모든 태그의 속성에 값이 있는지 본다. */
  function expectWellFormedTags(svg: string) {
    const body = svg.replace(/<style>[\s\S]*?<\/style>/, '');
    for (const tag of body.match(/<[a-zA-Z][^>]*>/g)!) {
      const rest = tag.replace(/^<[\w:-]+/, '').replace(/\s[\w:-]+="[^"]*"/g, '');
      expect(rest, tag.slice(0, 60)).toMatch(/^\s*\/?>$/);
    }
  }

  it('모든 속성에 값이 있는 올바른 XML이다', () => {
    // <img>로 읽는 SVG는 XML로 해석되므로 값 없는 속성이 하나라도 있으면 이미지가 깨진다.
    for (const layout of ['full', 'card'] as const) {
      expectWellFormedTags(renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, layout, theme: 'auto' }, { todayKey: TODAY }));
    }
  });

  it('대표 이미지가 있어도 첫 글자 타일을 먼저 그려 깨진 이미지가 빈 자리가 되지 않는다', () => {
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg({ ...base, name: 'Broken' }, { ...DEFAULT_BANNER_CONFIG, layout }, { todayKey: TODAY, iconHref: 'data:image/png;base64,AAAA' });
      expect(svg, layout).toContain('>B<');
      expect(svg, layout).toContain('<image href="data:image/png;base64,AAAA"');
      expect(svg, layout).toContain('clip-path="url(#tsb-icon)"');
      expect(svg.indexOf('fill="url(#tsb-tile)"'), layout).toBeGreaterThan(-1);
      expect(svg.indexOf('fill="url(#tsb-tile)"'), layout).toBeLessThan(svg.indexOf('<image'));
      expect(svg.indexOf('>B<'), layout).toBeLessThan(svg.indexOf('<image'));
      expectWellFormedTags(svg);
    }
  });

  it('확인된 대표 이미지는 첫 글자 타일 없이 이미지만 그려 투명한 부분에 글자가 비치지 않는다', () => {
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg(
        { ...base, name: 'Broken' },
        { ...DEFAULT_BANNER_CONFIG, layout },
        { todayKey: TODAY, iconHref: 'data:image/png;base64,AAAA', iconVerified: true }
      );
      expect(svg, layout).toContain('<image href="data:image/png;base64,AAAA"');
      expect(svg, layout).toContain('clip-path="url(#tsb-icon)"');
      expect(svg, layout).not.toContain('url(#tsb-tile)');
      expect(svg, layout).not.toContain('>B<');
      expectWellFormedTags(svg);
    }
    // 이미지가 없으면 확인 표시와 관계없이 타일이다.
    expect(renderBannerSvg({ ...base, name: 'Broken' }, DEFAULT_BANNER_CONFIG, { todayKey: TODAY, iconVerified: true })).toContain('>B<');
  });

  it('XML에 쓸 수 없는 제어 문자를 이름에서 지운다', () => {
    const dirty = {
      ...base,
      name: '\u0001bad\u0001name\uFFFE',
      models: [{ model: 'x\u0001\u0008\u000B\u000C\u001F\uFFFFy', tokens: 10, share: 1 }]
    };
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg(dirty, { ...DEFAULT_BANNER_CONFIG, layout }, { todayKey: TODAY });
      expect(svg, layout).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/);
      expect(svg, layout).toContain('>badname<');
      expect(svg, layout).toContain('>xy<');
      expectWellFormedTags(svg);
    }
    expect(escapeXml('a\tb\nc\rd')).toBe('a\tb\nc\rd');
  });

  it('넓은 글자만 있는 긴 이름도 기간 알약과 겹치지 않게 줄인다', () => {
    // 굵은 글꼴의 W와 @는 1em에 가깝다.
    expect(textWidth('W', 100)).toBeGreaterThanOrEqual(100);
    expect(textWidth('@', 100)).toBeGreaterThanOrEqual(100);
    const svg = renderBannerSvg({ ...base, name: 'W'.repeat(40) }, DEFAULT_BANNER_CONFIG, { todayKey: TODAY });
    const name = svg.match(/>(W+…)</)![1];
    // 전체형 머리: 이름은 x=60에서 시작하고 알약 앞에 12px를 비운다.
    const nameMax = 520 - 22 - periodPillWidth('전체 기간') - 12 - 60;
    expect(textWidth(name, 16, 700)).toBeLessThanOrEqual(nameMax);
    expect((name.length - 1) * 16).toBeLessThanOrEqual(nameMax);
  });

  it('사용자 입력 문자열을 XML 이스케이프한다', () => {
    for (const layout of ['full', 'card'] as const) {
      const svg = renderBannerSvg(summary(), { ...DEFAULT_BANNER_CONFIG, layout });
      expect(svg).toContain('Demo &lt;App&gt;');
      expect(svg).not.toContain('Demo <App>');
    }
    expect(escapeXml(`a&b"'`)).toBe('a&amp;b&quot;&apos;');
  });

  it('안내용 SVG는 새 테마 색과 14px 모서리를 쓴다', () => {
    const svg = renderMessageSvg('없는 프로젝트입니다');
    expect(svg).toContain('rx="14"');
    expect(svg).toContain('#08090b');
    expect(renderMessageSvg('x', 'light')).toContain('#ffffff');
  });
});

describe('buildHeatmapGrid', () => {
  it('오늘로 끝나고 단계별 색 수준을 매긴다', () => {
    const grid = buildHeatmapGrid(summary().daily, '2026-12-04', 4);
    expect(grid.weeks).toHaveLength(4);
    const cells = grid.weeks.flat();
    const today = cells.find((c) => c.date === '2026-12-04');
    expect(today?.level).toBe(4);
    expect(cells.find((c) => c.date === '2026-12-01')?.level).toBe(1);
    expect(cells.filter((c) => c.future).every((c) => c.date > '2026-12-04')).toBe(true);
    expect(grid.weeks[0][0].date < '2026-11-10').toBe(true);
    expect(grid.activeDays).toBe(2);
  });
});

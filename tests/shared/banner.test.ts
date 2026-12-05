import { describe, expect, it } from 'vitest';
import { BANNER_ACCENTS, BANNER_ACCENT_KEYS, nearestAccent } from '@/shared/bannerAccents';
import {
  DEFAULT_BANNER_CONFIG,
  bannerConfigToQuery,
  normalizeAccentValue,
  normalizeBannerConfig,
  parseBannerQuery
} from '@/shared/bannerConfig';
import { escapeXml, renderBannerSvg } from '@/shared/bannerSvg';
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
  it('강조색 프리셋의 색으로 칠한다', () => {
    const svg = renderBannerSvg(summary(), normalizeBannerConfig({ accent: 'purple' }));
    expect(svg).toContain('--accent:#a78bfa');
  });

  it('사용자 입력 문자열을 XML 이스케이프한다', () => {
    const svg = renderBannerSvg(summary(), DEFAULT_BANNER_CONFIG);
    expect(svg).toContain('Demo &lt;App&gt;');
    expect(svg).not.toContain('Demo <App>');
    expect(escapeXml(`a&b"'`)).toBe('a&amp;b&quot;&apos;');
  });

  it('기본값으로 모든 항목을 표시한다', () => {
    const svg = renderBannerSvg(summary(), DEFAULT_BANNER_CONFIG);
    expect(svg).toContain('data-testid="activity-heatmap"');
    expect(svg).toContain('data-testid="active-time-stat"');
    expect(svg).toContain('1.2M');
    expect(svg).toContain('$12.50');
    expect(svg).toContain('claude-sonnet-4');
    expect(svg).toContain('>#1<');
    expect(svg).toContain('>토큰<');
    expect(svg).toContain('>1시간 30분<');
    expect(svg).toContain('활동 2일');
  });

  it('꺼 둔 항목은 숨긴다', () => {
    const config = parseBannerQuery(new URLSearchParams('hide=graph,activeTime,cost,modelRank,modelTokens'));
    const svg = renderBannerSvg(summary(), config);
    expect(svg).not.toContain('activity-heatmap');
    expect(svg).not.toContain('active-time-stat');
    expect(svg).not.toContain('$12.50');
    expect(svg).not.toContain('>#1<');
    expect(svg).not.toContain('1M ·');
  });

  it('데이터가 없으면 활성 시간을 표시하지 않는다', () => {
    const svg = renderBannerSvg(summary({ activeTimeMs: null }), DEFAULT_BANNER_CONFIG);
    expect(svg).not.toContain('active-time-stat');
  });

  it('표시할 모델 수를 제한한다', () => {
    const svg = renderBannerSvg(summary(), normalizeBannerConfig({ maxModels: 1 }));
    expect(svg).toContain('claude-sonnet-4');
    expect(svg).not.toContain('gpt-5');
  });

  it('선택한 화폐와 전체 토큰 표기를 사용한다', () => {
    const svg = renderBannerSvg(summary(), normalizeBannerConfig({ currency: 'KRW', tokenFormat: 'full' }));
    expect(svg).toContain('₩17,250');
    expect(svg).toContain('1,234,567');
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

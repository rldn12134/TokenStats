import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BANNER_CONFIG,
  bannerConfigToQuery,
  normalizeAccent,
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

describe('banner config', () => {
  it('normalizes accents', () => {
    expect(normalizeAccent('FF6600')).toBe('#ff6600');
    expect(normalizeAccent('#f60')).toBe('#ff6600');
    expect(normalizeAccent('red')).toBeNull();
  });

  it('parses query overrides on top of a base config', () => {
    const base = normalizeBannerConfig({ currency: 'KRW', show: { graph: false } });
    const config = parseBannerQuery(
      new URLSearchParams('theme=light&accent=0af&period=last30&tokens=full&cost=compact&maxModels=99&show=graph&hide=cost,modelRank,bogus'),
      base
    );
    expect(config.theme).toBe('light');
    expect(config.accent).toBe('#00aaff');
    expect(config.period).toBe('last30');
    expect(config.tokenFormat).toBe('full');
    expect(config.costFormat).toBe('compact');
    expect(config.currency).toBe('KRW');
    expect(config.maxModels).toBe(10);
    expect(config.show.graph).toBe(true);
    expect(config.show.cost).toBe(false);
    expect(config.show.modelRank).toBe(false);
  });

  it('ignores invalid values', () => {
    const config = parseBannerQuery(new URLSearchParams('theme=neon&period=year&currency=XYZ&weeks=abc'));
    expect(config).toEqual(DEFAULT_BANNER_CONFIG);
  });

  it('round-trips through a minimal query string', () => {
    const config = normalizeBannerConfig({ accent: '#ff0000', currency: 'EUR', show: { graph: false } });
    const query = bannerConfigToQuery(config);
    expect(query).toBe('accent=ff0000&currency=EUR&hide=graph');
    expect(parseBannerQuery(new URLSearchParams(query))).toEqual(config);
  });
});

describe('renderBannerSvg', () => {
  it('escapes XML in user supplied text', () => {
    const svg = renderBannerSvg(summary(), DEFAULT_BANNER_CONFIG);
    expect(svg).toContain('Demo &lt;App&gt;');
    expect(svg).not.toContain('Demo <App>');
    expect(escapeXml(`a&b"'`)).toBe('a&amp;b&quot;&apos;');
  });

  it('renders all sections by default', () => {
    const svg = renderBannerSvg(summary(), DEFAULT_BANNER_CONFIG);
    expect(svg).toContain('data-testid="activity-heatmap"');
    expect(svg).toContain('data-testid="active-time-stat"');
    expect(svg).toContain('1.2M');
    expect(svg).toContain('$12.50');
    expect(svg).toContain('claude-sonnet-4');
    expect(svg).toContain('>#1<');
  });

  it('hides sections that are turned off', () => {
    const config = parseBannerQuery(new URLSearchParams('hide=graph,activeTime,cost,modelRank,modelTokens'));
    const svg = renderBannerSvg(summary(), config);
    expect(svg).not.toContain('activity-heatmap');
    expect(svg).not.toContain('active-time-stat');
    expect(svg).not.toContain('$12.50');
    expect(svg).not.toContain('>#1<');
    expect(svg).not.toContain('1M ·');
  });

  it('omits active time when no data exists', () => {
    const svg = renderBannerSvg(summary({ activeTimeMs: null }), DEFAULT_BANNER_CONFIG);
    expect(svg).not.toContain('active-time-stat');
  });

  it('limits the number of models', () => {
    const svg = renderBannerSvg(summary(), normalizeBannerConfig({ maxModels: 1 }));
    expect(svg).toContain('claude-sonnet-4');
    expect(svg).not.toContain('gpt-5');
  });

  it('uses the selected currency and full token format', () => {
    const svg = renderBannerSvg(summary(), normalizeBannerConfig({ currency: 'KRW', tokenFormat: 'full' }));
    expect(svg).toContain('₩17,250');
    expect(svg).toContain('1,234,567');
  });
});

describe('buildHeatmapGrid', () => {
  it('ends on today and assigns levels', () => {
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

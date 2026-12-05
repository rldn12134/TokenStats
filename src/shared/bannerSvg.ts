import { BANNER_ACCENTS } from './bannerAccents';
import type { BannerConfig } from './bannerConfig';
import { formatCost, formatDuration, formatPercent, formatTokens } from './formatters';
import { buildHeatmapGrid } from './heatmap';
import { PERIOD_LABELS, type ProjectSummary } from './types';

export const BANNER_WIDTH = 520;
const PAD = 20;
const INNER = BANNER_WIDTH - PAD * 2;
const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', Helvetica, Arial, sans-serif";

const THEMES = {
  dark: { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e', empty: '#161b22', track: '#21262d' },
  light: { bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#656d76', empty: '#ebedf0', track: '#eaeef2' }
} as const;

const LEVEL_OPACITY = [0, 0.3, 0.5, 0.75, 1];

export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncate(value: string, max: number): string {
  const chars = Array.from(value);
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : value;
}

function themeVars(theme: (typeof THEMES)['dark' | 'light']): string {
  return `--bg:${theme.bg};--border:${theme.border};--text:${theme.text};--muted:${theme.muted};--empty:${theme.empty};--track:${theme.track}`;
}

function styleBlock(config: BannerConfig): string {
  const base = config.theme === 'light' ? THEMES.light : THEMES.dark;
  let css = `.tsb{${themeVars(base)};--accent:${BANNER_ACCENTS[config.accent].color}}`;
  if (config.theme === 'auto') {
    css += `@media (prefers-color-scheme: light){.tsb{${themeVars(THEMES.light)}}}`;
  }
  css +=
    `.tsb .bg{fill:var(--bg);stroke:var(--border)}` +
    `.tsb text{font-family:${FONT};fill:var(--text)}` +
    `.tsb .muted{fill:var(--muted)}` +
    `.tsb .accent{fill:var(--accent)}` +
    `.tsb .track{fill:var(--track)}` +
    `.tsb .c0{fill:var(--empty)}` +
    LEVEL_OPACITY.slice(1)
      .map((opacity, i) => `.tsb .c${i + 1}{fill:var(--accent);fill-opacity:${opacity}}`)
      .join('');
  return `<style>${css}</style>`;
}

interface Section {
  height: number;
  render: (top: number) => string;
}

function statsSection(summary: ProjectSummary, config: BannerConfig): Section | null {
  const stats: { label: string; value: string; testId?: string; accent?: boolean }[] = [];
  if (config.show.tokens) {
    stats.push({ label: '토큰', value: formatTokens(summary.tokens, config.tokenFormat), accent: true });
  }
  if (config.show.cost) {
    stats.push({ label: '비용', value: formatCost(summary.costUsd, config.currency, config.costFormat) });
  }
  if (config.show.activeTime && summary.activeTimeMs !== null) {
    stats.push({ label: '활성 시간', value: formatDuration(summary.activeTimeMs), testId: 'active-time-stat' });
  }
  if (!stats.length) return null;
  const column = INNER / stats.length;
  return {
    height: 52,
    render: (top) =>
      stats
        .map((stat, i) => {
          const x = PAD + column * i;
          const attrs = stat.testId ? ` data-testid="${stat.testId}"` : '';
          return (
            `<g${attrs}>` +
            `<text x="${x}" y="${top + 12}" font-size="11" class="muted">${escapeXml(stat.label)}</text>` +
            `<text x="${x}" y="${top + 40}" font-size="24" font-weight="700"${stat.accent ? ' class="accent"' : ''}>${escapeXml(stat.value)}</text>` +
            `</g>`
          );
        })
        .join('')
  };
}

function modelsSection(summary: ProjectSummary, config: BannerConfig): Section | null {
  if (!config.show.models || summary.models.length === 0) return null;
  const models = summary.models.slice(0, config.maxModels);
  const rowHeight = 28;
  const rankWidth = config.show.modelRank ? 26 : 0;
  return {
    height: 20 + models.length * rowHeight,
    render: (top) => {
      let out = `<text x="${PAD}" y="${top + 11}" font-size="11" class="muted">사용 모델</text>`;
      models.forEach((model, i) => {
        const y = top + 20 + i * rowHeight;
        const values = config.show.modelTokens
          ? `${formatTokens(model.tokens, config.tokenFormat)} · ${formatPercent(model.share)}`
          : formatPercent(model.share);
        if (config.show.modelRank) {
          out += `<text x="${PAD}" y="${y + 13}" font-size="12" font-weight="600" class="muted">#${i + 1}</text>`;
        }
        out +=
          `<text x="${PAD + rankWidth}" y="${y + 13}" font-size="13">${escapeXml(truncate(model.model, 40))}</text>` +
          `<text x="${PAD + INNER}" y="${y + 13}" font-size="12" text-anchor="end" class="muted">${escapeXml(values)}</text>`;
        const barX = PAD + rankWidth;
        const barW = INNER - rankWidth;
        const fill = Math.max(model.share > 0 ? 2 : 0, Math.round(barW * Math.min(1, model.share)));
        out +=
          `<rect x="${barX}" y="${y + 18}" width="${barW}" height="4" rx="2" class="track"/>` +
          `<rect x="${barX}" y="${y + 18}" width="${fill}" height="4" rx="2" class="accent"/>`;
      });
      return out;
    }
  };
}

function graphSection(summary: ProjectSummary, config: BannerConfig, todayKey: string): Section | null {
  if (!config.show.graph) return null;
  const gap = 2;
  // 배너 너비를 채우되, 기간이 짧으면 칸 크기를 제한하고 가운데 정렬한다.
  const cell = Math.min(15, Math.floor(((INNER + gap) / config.weeks - gap) * 10) / 10);
  const grid = buildHeatmapGrid(summary.daily, todayKey, config.weeks);
  const step = cell + gap;
  const left = PAD + Math.max(0, Math.round((INNER - (config.weeks * step - gap)) / 2));
  return {
    height: 20 + 14 + step * 7,
    render: (top) => {
      let out =
        `<g data-testid="activity-heatmap">` +
        `<text x="${PAD}" y="${top + 11}" font-size="11" class="muted">활동</text>` +
        `<text x="${PAD + INNER}" y="${top + 11}" font-size="11" text-anchor="end" class="muted">활동 ${grid.activeDays}일</text>`;
      const gridTop = top + 20 + 14;
      for (const month of grid.months) {
        out += `<text x="${(left + month.week * step).toFixed(1)}" y="${gridTop - 4}" font-size="9" class="muted">${month.label}</text>`;
      }
      grid.weeks.forEach((week, w) => {
        week.forEach((day, d) => {
          if (day.future) return;
          out += `<rect x="${(left + w * step).toFixed(1)}" y="${(gridTop + d * step).toFixed(1)}" width="${cell}" height="${cell}" rx="2" class="c${day.level}"/>`;
        });
      });
      return `${out}</g>`;
    }
  };
}

export interface RenderBannerOptions {
  /** 활동 그래프의 마지막 날짜. 기본값은 일별 데이터의 마지막 날 또는 오늘(UTC). */
  todayKey?: string;
}

export function renderBannerSvg(summary: ProjectSummary, config: BannerConfig, options: RenderBannerOptions = {}): string {
  const todayKey =
    options.todayKey ?? summary.daily.at(-1)?.date ?? new Date().toISOString().slice(0, 10);
  const sections = [
    statsSection(summary, config),
    modelsSection(summary, config),
    graphSection(summary, config, todayKey)
  ].filter((section): section is Section => section !== null);

  const headerHeight = 44;
  const sectionGap = 18;
  let body = '';
  let y = headerHeight;
  for (const section of sections) {
    y += sectionGap;
    body += section.render(y);
    y += section.height;
  }
  const height = y + PAD;
  const title = `${summary.name} — ${formatTokens(summary.tokens, config.tokenFormat)} 토큰 (${PERIOD_LABELS[summary.period]})`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BANNER_WIDTH}" height="${height}" viewBox="0 0 ${BANNER_WIDTH} ${height}" class="tsb" role="img" aria-label="${escapeXml(title)}">` +
    `<title>${escapeXml(title)}</title>` +
    styleBlock(config) +
    `<rect x="0.5" y="0.5" width="${BANNER_WIDTH - 1}" height="${height - 1}" rx="8" class="bg"/>` +
    `<rect x="0" y="0" width="4" height="${height}" rx="2" class="accent"/>` +
    `<text x="${PAD}" y="${PAD + 16}" font-size="16" font-weight="700">${escapeXml(truncate(summary.name, 40))}</text>` +
    `<text x="${PAD + INNER}" y="${PAD + 15}" font-size="12" text-anchor="end" class="muted">${escapeXml(PERIOD_LABELS[summary.period])}</text>` +
    body +
    `</svg>`
  );
}

export function renderMessageSvg(message: string, theme: 'dark' | 'light' = 'dark'): string {
  const colors = THEMES[theme];
  const height = 60;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BANNER_WIDTH}" height="${height}" viewBox="0 0 ${BANNER_WIDTH} ${height}" role="img" aria-label="${escapeXml(message)}">` +
    `<rect x="0.5" y="0.5" width="${BANNER_WIDTH - 1}" height="${height - 1}" rx="8" fill="${colors.bg}" stroke="${colors.border}"/>` +
    `<text x="${BANNER_WIDTH / 2}" y="${height / 2 + 5}" font-size="13" text-anchor="middle" font-family="${FONT}" fill="${colors.muted}">${escapeXml(message)}</text>` +
    `</svg>`
  );
}

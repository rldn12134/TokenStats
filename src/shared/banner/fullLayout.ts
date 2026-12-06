import type { BannerConfig } from '../bannerConfig';
import { buildContributionGrid } from '../contribution';
import { formatCost, formatDuration, formatPercent, formatTokens } from '../formatters';
import { PERIOD_LABELS, type ProjectSummary } from '../types';
import {
  BANNER_WIDTH,
  INNER,
  PAD,
  activeDays,
  bannerFooter,
  escapeXml,
  fitFontSize,
  fitText,
  grassCells,
  hLine,
  modelMarker,
  modelPaint,
  paintAttrs,
  periodPill,
  periodPillWidth,
  projectTile,
  type TileIcon,
  text,
  textWidth
} from './parts';

export interface LayoutResult {
  height: number;
  body: string;
}

interface Section {
  height: number;
  /** 구역 top부터 그린 내용 아래 끝까지의 거리. */
  inkBottom: number;
  render: (top: number) => string;
}

const HEADER_HEIGHT = 56;
const MODEL_ROW = 44;
/** 구역이 하나도 없을 때 머리의 아래 끝. */
const HEADER_INK_BOTTOM = 46;
const MAX_PROJECT_CHARS = 28;
const MAX_MODEL_CHARS = 34;

function statsSection(summary: ProjectSummary, config: BannerConfig): Section | null {
  const stats: { label: string; value: string; className: string; testId?: string }[] = [];
  if (config.show.tokens) {
    stats.push({ label: '토큰', value: formatTokens(summary.tokens, config.tokenFormat), className: 'tk' });
  }
  if (config.show.cost) {
    stats.push({ label: '비용', value: formatCost(summary.costUsd, config.currency, config.costFormat), className: 'tx' });
  }
  if (config.show.activeTime && summary.activeTimeMs !== null) {
    stats.push({ label: '활성 시간', value: formatDuration(summary.activeTimeMs), className: 'tx', testId: 'active-time-stat' });
  }
  if (!stats.length) return null;
  const column = INNER / stats.length;
  return {
    height: 80,
    inkBottom: 55,
    render: (top) =>
      stats
        .map((stat, i) => {
          const x = PAD + column * i;
          const size = fitFontSize(stat.value, 26, column - 20);
          return (
            `<g${stat.testId ? ` data-testid="${stat.testId}"` : ''}>` +
            text(x, top + 24, 11.5, stat.label, 'class="mu"') +
            text(x, top + 55, size, stat.value, `class="${stat.className}" font-weight="700" letter-spacing="-0.02em"`) +
            `</g>`
          );
        })
        .join('')
  };
}

function modelsSection(summary: ProjectSummary, config: BannerConfig): Section | null {
  if (!config.show.models || summary.models.length === 0) return null;
  const models = summary.models.slice(0, config.maxModels);
  const topShare = models[0].share;
  return {
    height: 50 + models.length * MODEL_ROW,
    inkBottom: 25 + models.length * MODEL_ROW,
    render: (top) => {
      let out = text(PAD, top + 24, 11.5, '사용 모델', 'class="mu"');
      models.forEach((model, i) => {
        const y = top + 54 + i * MODEL_ROW;
        const tokens = formatTokens(model.tokens, config.tokenFormat);
        const percent = formatPercent(model.share);
        const valuesWidth = config.show.modelTokens ? textWidth(`${tokens} · ${percent}`, 12) : textWidth(percent, 12);
        const values = config.show.modelTokens
          ? `<text x="${PAD + INNER}" y="${y}" font-size="12" class="mu" text-anchor="end">${escapeXml(tokens)} <tspan class="fa">· ${escapeXml(percent)}</tspan></text>`
          : text(PAD + INNER, y, 12, percent, 'class="mu" text-anchor="end"');
        let nameX = PAD + 24;
        let rank = '';
        if (config.show.modelRank) {
          const label = `#${i + 1}`;
          rank = text(nameX, y, 12, label, 'class="fa" font-weight="600"');
          nameX += textWidth(label, 12, 600) + 6;
        }
        const name = fitText(model.model, MAX_MODEL_CHARS, PAD + INNER - valuesWidth - 14 - nameX, 13, 500);
        const ratio = topShare > 0 ? Math.min(1, model.share / topShare) : 0;
        const fill = model.share > 0 ? Math.max(3, Math.round(INNER * ratio)) : 0;
        out +=
          `<g data-model-row="${i + 1}">` +
          modelMarker(model.model, PAD, y - 13, 16, config) +
          rank +
          text(nameX, y, 13, name, 'class="tx" font-weight="500"') +
          values +
          `<rect x="${PAD}" y="${y + 11}" width="${INNER}" height="4" rx="2" class="tr"/>` +
          (fill > 0 ? `<rect x="${PAD}" y="${y + 11}" width="${fill}" height="4" rx="2" ${paintAttrs(modelPaint(model.model, config))}/>` : '') +
          `</g>`;
      });
      return out;
    }
  };
}

function graphSection(summary: ProjectSummary, config: BannerConfig, todayKey: string): Section | null {
  if (!config.show.graph) return null;
  const gap = 2.6;
  // 배너 폭을 채우되 기간이 짧으면 칸 크기를 제한하고 가운데 정렬한다.
  const cell = Math.min(14.5, Math.floor(((INNER + gap) / config.weeks - gap) * 10) / 10);
  const step = cell + gap;
  const grid = buildContributionGrid(summary.daily, todayKey, config.weeks);
  const left = PAD + Math.max(0, (INNER - (config.weeks * step - gap)) / 2);
  const gridHeight = 7 * step - gap;
  return {
    height: 50 + gridHeight,
    inkBottom: 50 + gridHeight,
    render: (top) => {
      const gridTop = top + 50;
      let out =
        `<g data-testid="activity-heatmap">` +
        text(PAD, top + 24, 11.5, '활동', 'class="mu"') +
        text(PAD + INNER, top + 24, 11.5, `최근 ${config.weeks}주 · ${activeDays(grid.weeks)}일`, 'class="fa" text-anchor="end"');
      for (const month of grid.months) {
        out += text(left + month.week * step, gridTop - 6, 9.5, month.label, 'class="fa"');
      }
      out += grassCells(grid.weeks, left, gridTop, cell, gap);
      return `${out}</g>`;
    }
  };
}

/** 전체형(A): 머리, 수치 3칸, 사용 모델, 활동 잔디, 오른쪽 아래 하단 문구. */
export function renderFullLayout(
  summary: ProjectSummary,
  config: BannerConfig,
  todayKey: string,
  icon: TileIcon
): LayoutResult {
  const period = PERIOD_LABELS[summary.period];
  const nameX = PAD + 38;
  const nameMax = BANNER_WIDTH - PAD - periodPillWidth(period) - 12 - nameX;
  let body =
    projectTile(PAD, 18, 28, summary.name, icon) +
    text(nameX, 37, 16, fitText(summary.name, MAX_PROJECT_CHARS, nameMax, 16, 700), 'class="tx" font-weight="700" letter-spacing="-0.01em"') +
    periodPill(BANNER_WIDTH - PAD, 21, period);

  const sections = [statsSection(summary, config), modelsSection(summary, config), graphSection(summary, config, todayKey)].filter(
    (section): section is Section => section !== null
  );
  let y = HEADER_HEIGHT;
  let ink = HEADER_INK_BOTTOM;
  sections.forEach((section, i) => {
    if (i > 0) body += hLine(y);
    body += section.render(y);
    ink = y + section.inkBottom;
    y += section.height;
  });
  // 먼저 반올림해 문구 기준선과 높이가 정수로 맞게 한다.
  ink = Math.round(ink);
  if (!config.footerText) return { height: ink + 22, body };
  const baseline = ink + 25;
  body += bannerFooter(baseline, config.footerText);
  return { height: baseline + 20, body };
}

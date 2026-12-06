import type { BannerConfig } from '../bannerConfig';
import { buildContributionGrid } from '../contribution';
import { formatCost, formatDuration, formatTokens } from '../formatters';
import { PERIOD_LABELS, type ProjectSummary } from '../types';
import type { LayoutResult } from './fullLayout';
import {
  BANNER_WIDTH,
  PAD,
  bannerFooter,
  fitFontSize,
  fitText,
  grassCells,
  hLine,
  modelMarker,
  periodPill,
  periodPillWidth,
  projectTile,
  type TileIcon,
  text,
  textWidth
} from './parts';

const HEADER_HEIGHT = 64;
const MIDDLE_HEIGHT = 96;
const MAX_PROJECT_CHARS = 24;
const MINI_WEEKS = 16;
const MINI_CELL = 8;
const MINI_GAP = 2;
const MINI_WIDTH = MINI_WEEKS * (MINI_CELL + MINI_GAP) - MINI_GAP;
/** 카드 아래 줄에 보이는 주요 모델 수의 상한. */
const MAX_CARD_MODELS = 3;
const RIGHT = BANNER_WIDTH - PAD;

function header(summary: ProjectSummary, icon: TileIcon): string {
  const period = PERIOD_LABELS[summary.period];
  const x = PAD + 58;
  const maxWidth = RIGHT - periodPillWidth(period) - 12 - x;
  return (
    projectTile(PAD, 20, 44, summary.name, icon) +
    text(x, 39, 16, fitText(summary.name, MAX_PROJECT_CHARS, maxWidth, 16, 700), 'class="tx" font-weight="700"') +
    text(x, 57, 11.5, fitText(`/${summary.slug}`, 40, maxWidth, 11.5), 'class="fa"') +
    periodPill(RIGHT, 21, period)
  );
}

/** 가운데 줄: 큰 토큰 숫자와 오른쪽의 최근 16주 작은 잔디. 둘 다 꺼져 있으면 null. */
function middle(summary: ProjectSummary, config: BannerConfig, todayKey: string, top: number): string | null {
  if (!config.show.tokens && !config.show.graph) return null;
  let out = '';
  const grassLeft = RIGHT - MINI_WIDTH;
  if (config.show.tokens) {
    const value = formatTokens(summary.tokens, config.tokenFormat);
    const labelWidth = textWidth('토큰', 14, 500);
    const limit = (config.show.graph ? grassLeft - 18 : RIGHT) - PAD - 10 - labelWidth;
    const size = fitFontSize(value, 42, limit, 700, 20);
    const valueWidth = Math.min(limit, textWidth(value, size, 700) * 0.97);
    out +=
      text(PAD, top + 64, size, value, 'class="tx" font-weight="700" letter-spacing="-0.03em"') +
      text(PAD + valueWidth + 10, top + 64, 14, '토큰', 'class="mu" font-weight="500"');
  }
  if (config.show.graph) {
    const grid = buildContributionGrid(summary.daily, todayKey, MINI_WEEKS);
    out += `<g data-testid="mini-heatmap">${grassCells(grid.weeks, grassLeft, top + 20, MINI_CELL, MINI_GAP, 'data-mini-cell=""')}</g>`;
  }
  return out;
}

/** 아래 줄: 비용, 활성 시간, 주요 모델. 모두 꺼져 있으면 null. */
function bottom(summary: ProjectSummary, config: BannerConfig, top: number): string | null {
  const columns: { label: string; value: string; minWidth: number; testId?: string }[] = [];
  if (config.show.cost) {
    columns.push({ label: '비용', value: formatCost(summary.costUsd, config.currency, config.costFormat), minWidth: 110 });
  }
  if (config.show.activeTime && summary.activeTimeMs !== null) {
    columns.push({ label: '활성 시간', value: formatDuration(summary.activeTimeMs), minWidth: 95, testId: 'active-time-stat' });
  }
  if (!columns.length && !config.show.models) return null;
  let out = hLine(top);
  let x = PAD;
  for (const column of columns) {
    out +=
      `<g${column.testId ? ` data-testid="${column.testId}"` : ''}>` +
      text(x, top + 24, 11, column.label, 'class="mu"') +
      text(x, top + 45, 14, column.value, 'class="tx" font-weight="700"') +
      `</g>`;
    x += Math.max(column.minWidth, Math.ceil(textWidth(column.value, 14, 700) + 22));
  }
  if (config.show.models) {
    out += text(x, top + 24, 11, '주요 모델', 'class="mu"');
    const candidates = summary.models.slice(0, Math.min(config.maxModels, MAX_CARD_MODELS));
    let shown = 0;
    let cursor = x;
    for (const model of candidates) {
      const room = RIGHT - cursor - 18;
      const fullWidth = textWidth(model.model, 12, 600);
      // 첫 모델은 말줄임해서라도 보여주고, 나머지는 다 들어갈 때만 보여준다.
      if (fullWidth > room && (shown > 0 || room < 40)) break;
      const name = fitText(model.model, 80, room, 12, 600);
      out +=
        `<g data-card-model="${shown + 1}">` +
        modelMarker(model.model, cursor, top + 33, 14, config) +
        text(cursor + 18, top + 45, 12, name, 'class="tx" font-weight="600"') +
        `</g>`;
      cursor += 18 + textWidth(name, 12, 600) + 12;
      shown += 1;
    }
    if (shown === 0) out += text(x, top + 45, 14, '—', 'class="fa" font-weight="700"');
  }
  return out;
}

/** 카드형(C): 대표 이미지·이름·/slug·기간, 큰 토큰 숫자와 작은 잔디, 비용·활성 시간·주요 모델, 오른쪽 아래 하단 문구. */
export function renderCardLayout(
  summary: ProjectSummary,
  config: BannerConfig,
  todayKey: string,
  icon: TileIcon
): LayoutResult {
  let body = header(summary, icon);
  const middleTop = HEADER_HEIGHT;
  const center = middle(summary, config, todayKey, middleTop);
  const bottomTop = center !== null ? middleTop + MIDDLE_HEIGHT : middleTop + 16;
  const lower = bottom(summary, config, bottomTop);
  if (center !== null) body += center;
  // ink: 그린 내용의 아래 끝.
  let ink: number;
  if (lower !== null) {
    body += lower;
    ink = bottomTop + 48;
  } else if (center !== null) {
    ink = config.show.graph ? middleTop + 20 + 7 * (MINI_CELL + MINI_GAP) - MINI_GAP : middleTop + 67;
  } else {
    ink = HEADER_HEIGHT;
  }
  if (!config.footerText) return { height: ink + 18, body };
  const baseline = ink + 21;
  body += bannerFooter(baseline, config.footerText);
  return { height: baseline + 18, body };
}

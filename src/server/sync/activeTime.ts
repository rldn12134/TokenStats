export const MESSAGE_ACTIVE_WINDOW_MS = 15 * 60_000;
const DAY_MS = 86_400_000;

export interface ActiveTimeInput {
  timedDurationMs?: unknown;
  messageCount?: unknown;
  startedAt?: unknown;
  lastUsedAt?: unknown;
}

function finiteNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : 0;
}

function timestamp(value: unknown): number | null {
  if (typeof value !== 'string' || !value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * 세션(또는 세션의 하루치)이 실제로 사용된 시간을 추정한다.
 *
 * 1. token-monitor가 측정한 생성 시간(`timedDurationMs`)이 있으면 그 값을 쓴다.
 * 2. 없으면 세션의 시작~마지막 사용 시간을 쓰되, 메시지당 최대 15분으로 제한해
 *    밤새 열어 둔 세션이 몇 시간으로 계산되지 않게 한다.
 * 3. 둘 다 없으면 `null`.
 */
export function computeSessionActiveTimeMs(session: ActiveTimeInput): number | null {
  const timed = Math.round(finiteNumber(session.timedDurationMs));
  if (timed > 0) return Math.min(timed, DAY_MS);
  const start = timestamp(session.startedAt);
  const end = timestamp(session.lastUsedAt);
  if (start === null || end === null || end < start) return null;
  const messages = Math.max(1, Math.round(finiteNumber(session.messageCount)));
  return Math.min(end - start, messages * MESSAGE_ACTIVE_WINDOW_MS, DAY_MS);
}

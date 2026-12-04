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
 * Estimate how long a session (or one day's slice of it) was actively used.
 *
 * 1. token-monitor's measured generation time (`timedDurationMs`) when present.
 * 2. Otherwise the session's wall-clock span, capped at 15 minutes per message
 *    so a session left open overnight does not count as hours of work.
 * 3. `null` when neither is available.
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

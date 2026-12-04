import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'tokenstats_admin';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function adminPasswordConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.ADMIN_PASSWORD);
}

function sessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  return sha256(`tokenstats-session:${env.ADMIN_PASSWORD ?? ''}`).toString('hex');
}

/** Constant-time comparison against ADMIN_PASSWORD. Always false when unset. */
export function verifyAdminPassword(input: unknown, env: NodeJS.ProcessEnv = process.env): boolean {
  const expected = env.ADMIN_PASSWORD;
  if (!expected || typeof input !== 'string') return false;
  return timingSafeEqual(sha256(input), sha256(expected));
}

function sign(payload: string, env: NodeJS.ProcessEnv): string {
  return createHmac('sha256', sessionSecret(env)).update(payload).digest('base64url');
}

export function createSessionToken(nowMs = Date.now(), env: NodeJS.ProcessEnv = process.env): string {
  const payload = `v1.${nowMs + SESSION_TTL_MS}`;
  return `${payload}.${sign(payload, env)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowMs = Date.now(),
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (!token || !env.ADMIN_PASSWORD) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires <= nowMs) return false;
  const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`, env));
  const actual = Buffer.from(parts[2]);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

export function isAdminRequest(request: Request, nowMs = Date.now()): boolean {
  return verifySessionToken(readCookie(request.headers.get('cookie'), ADMIN_COOKIE), nowMs);
}

export function sessionCookie(token: string, secure: boolean): string {
  const attrs = [
    `${ADMIN_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearSessionCookie(): string {
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/* Basic in-memory brute-force protection for the login endpoint. */
const failures = new Map<string, { count: number; resetAt: number }>();
const MAX_FAILURES = 5;
const WINDOW_MS = 60_000;

export function loginRateLimited(key: string, nowMs = Date.now()): boolean {
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= nowMs) return false;
  return entry.count >= MAX_FAILURES;
}

export function recordLoginFailure(key: string, nowMs = Date.now()): void {
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= nowMs) failures.set(key, { count: 1, resetAt: nowMs + WINDOW_MS });
  else entry.count += 1;
}

export function clearLoginFailures(key: string): void {
  failures.delete(key);
}

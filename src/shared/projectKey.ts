/**
 * token-monitor의 canonicalProjectKey와 동일하게 동작해, Hub의 `periods.*.projects`
 * 키와 폴더 키가 일치하도록 한다.
 */
export function canonicalProjectKey(value: unknown): string {
  return String(value ?? '')
    .trim()
    .normalize('NFC')
    .toLowerCase()
    .normalize('NFC');
}

/** token-monitor의 deterministicProjectLabel과 동일. */
export function deterministicProjectLabel(a: unknown, b: unknown): string {
  const left = String(a ?? '').trim();
  const right = String(b ?? '').trim();
  if (!left) return right;
  if (!right) return left;
  return left < right ? left : right;
}

export function slugify(value: string): string {
  const slug = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug;
}

export function isValidSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(value);
}

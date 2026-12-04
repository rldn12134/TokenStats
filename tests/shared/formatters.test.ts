import { describe, expect, it } from 'vitest';
import {
  formatCompactNumber,
  formatCost,
  formatDuration,
  formatPercent,
  formatTokens,
  normalizeCurrency
} from '@/shared/formatters';
import { canonicalProjectKey, deterministicProjectLabel, isValidSlug, slugify } from '@/shared/projectKey';

describe('formatTokens', () => {
  it('formats compact values with K/M/B and strips trailing zeros', () => {
    expect(formatTokens(0)).toBe('0');
    expect(formatTokens(999)).toBe('999');
    expect(formatTokens(1000)).toBe('1K');
    expect(formatTokens(1250)).toBe('1.3K');
    expect(formatTokens(1_000_000)).toBe('1M');
    expect(formatTokens(2_340_000_000)).toBe('2.3B');
  });

  it('promotes to the next unit when rounding reaches 1000', () => {
    expect(formatCompactNumber(999_950)).toBe('1M');
    expect(formatCompactNumber(999_960_000)).toBe('1B');
  });

  it('formats full values with thousands separators', () => {
    expect(formatTokens(1_234_567, 'full')).toBe('1,234,567');
  });
});

describe('formatCost', () => {
  it('formats USD with two decimals', () => {
    expect(formatCost(12.345)).toBe('$12.35');
    expect(formatCost(1234.5)).toBe('$1,234.50');
  });

  it('converts to KRW with zero decimals', () => {
    expect(formatCost(10, 'KRW')).toBe('₩13,800');
  });

  it('compacts large amounts only in compact mode', () => {
    expect(formatCost(1234.5, 'USD', 'compact')).toBe('$1.2K');
    expect(formatCost(10, 'KRW', 'compact')).toBe('₩13.8K');
    expect(formatCost(0.125, 'USD', 'compact')).toBe('$0.13');
  });

  it('falls back to USD for unknown currencies', () => {
    expect(normalizeCurrency('krw')).toBe('KRW');
    expect(normalizeCurrency('XYZ')).toBe('USD');
  });
});

describe('formatDuration', () => {
  it('formats hours and minutes', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(30_000)).toBe('<1m');
    expect(formatDuration(45 * 60_000)).toBe('45m');
    expect(formatDuration(90 * 60_000)).toBe('1h 30m');
    expect(formatDuration(3 * 3_600_000)).toBe('3h');
  });
});

describe('formatPercent', () => {
  it('formats shares', () => {
    expect(formatPercent(0.5)).toBe('50%');
    expect(formatPercent(0.1234)).toBe('12.3%');
    expect(formatPercent(0.0001)).toBe('<0.1%');
  });
});

describe('project keys', () => {
  it('matches token-monitor canonicalisation', () => {
    expect(canonicalProjectKey('  MyApp ')).toBe('myapp');
    expect(canonicalProjectKey('A')).toBe(canonicalProjectKey('a'));
  });

  it('chooses the lexicographically smaller label', () => {
    expect(deterministicProjectLabel('a', 'A')).toBe('A');
    expect(deterministicProjectLabel('', 'B')).toBe('B');
  });

  it('slugifies names', () => {
    expect(slugify('My Cool App!')).toBe('my-cool-app');
    expect(isValidSlug('my-cool-app')).toBe(true);
    expect(isValidSlug('-bad')).toBe(false);
  });
});

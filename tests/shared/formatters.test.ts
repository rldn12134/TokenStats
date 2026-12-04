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
  it('K/M/B 단위로 요약하고 끝자리 0을 없앤다', () => {
    expect(formatTokens(0)).toBe('0');
    expect(formatTokens(999)).toBe('999');
    expect(formatTokens(1000)).toBe('1K');
    expect(formatTokens(1250)).toBe('1.3K');
    expect(formatTokens(1_000_000)).toBe('1M');
    expect(formatTokens(2_340_000_000)).toBe('2.3B');
  });

  it('반올림 결과가 1000이 되면 다음 단위로 올린다', () => {
    expect(formatCompactNumber(999_950)).toBe('1M');
    expect(formatCompactNumber(999_960_000)).toBe('1B');
  });

  it('전체 숫자는 천 단위 구분 기호로 표시한다', () => {
    expect(formatTokens(1_234_567, 'full')).toBe('1,234,567');
  });
});

describe('formatCost', () => {
  it('USD는 소수점 둘째 자리까지 표시한다', () => {
    expect(formatCost(12.345)).toBe('$12.35');
    expect(formatCost(1234.5)).toBe('$1,234.50');
  });

  it('KRW로 환산하고 소수점 없이 표시한다', () => {
    expect(formatCost(10, 'KRW')).toBe('₩13,800');
  });

  it('요약 모드에서만 큰 금액을 줄여 표시한다', () => {
    expect(formatCost(1234.5, 'USD', 'compact')).toBe('$1.2K');
    expect(formatCost(10, 'KRW', 'compact')).toBe('₩13.8K');
    expect(formatCost(0.125, 'USD', 'compact')).toBe('$0.13');
  });

  it('알 수 없는 화폐는 USD로 처리한다', () => {
    expect(normalizeCurrency('krw')).toBe('KRW');
    expect(normalizeCurrency('XYZ')).toBe('USD');
  });
});

describe('formatDuration', () => {
  it('시간과 분으로 표시한다', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(0)).toBe('0분');
    expect(formatDuration(30_000)).toBe('1분 미만');
    expect(formatDuration(45 * 60_000)).toBe('45분');
    expect(formatDuration(90 * 60_000)).toBe('1시간 30분');
    expect(formatDuration(3 * 3_600_000)).toBe('3시간');
  });
});

describe('formatPercent', () => {
  it('비율을 표시한다', () => {
    expect(formatPercent(0.5)).toBe('50%');
    expect(formatPercent(0.1234)).toBe('12.3%');
    expect(formatPercent(0.0001)).toBe('<0.1%');
  });
});

describe('프로젝트 키', () => {
  it('token-monitor의 키 정규화와 일치한다', () => {
    expect(canonicalProjectKey('  MyApp ')).toBe('myapp');
    expect(canonicalProjectKey('A')).toBe(canonicalProjectKey('a'));
  });

  it('사전순으로 앞선 라벨을 고른다', () => {
    expect(deterministicProjectLabel('a', 'A')).toBe('A');
    expect(deterministicProjectLabel('', 'B')).toBe('B');
  });

  it('이름으로 슬러그를 만든다', () => {
    expect(slugify('My Cool App!')).toBe('my-cool-app');
    expect(isValidSlug('my-cool-app')).toBe(true);
    expect(isValidSlug('-bad')).toBe(false);
  });
});

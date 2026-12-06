import { describe, expect, it } from 'vitest';
import { DEFAULT_DETAIL_VISIBILITY, DETAIL_SECTIONS, normalizeDetailVisibility } from '@/shared/detailVisibility';

describe('공개 항목 설정 정규화', () => {
  it('빈 입력과 잘못된 입력은 모두 켜짐이다', () => {
    for (const input of [undefined, null, '{}', [], 42]) {
      expect(normalizeDetailVisibility(input)).toEqual(DEFAULT_DETAIL_VISIBILITY);
    }
    expect(Object.values(DEFAULT_DETAIL_VISIBILITY).every(Boolean)).toBe(true);
    expect(Object.keys(DEFAULT_DETAIL_VISIBILITY)).toEqual([...DETAIL_SECTIONS]);
  });

  it('boolean 값만 받고 모르는 키는 버린다', () => {
    const result = normalizeDetailVisibility({ cost: false, models: 'no', unknown: false, sessions: false });
    expect(result).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, cost: false, sessions: false });
    expect(result).not.toHaveProperty('unknown');
  });

  it('base 위에 합친다', () => {
    const base = { ...DEFAULT_DETAIL_VISIBILITY, cost: false };
    expect(normalizeDetailVisibility({ daily: false }, base)).toEqual({ ...base, daily: false });
    expect(base.daily).toBe(true);
  });
});

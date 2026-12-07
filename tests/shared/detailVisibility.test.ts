import { describe, expect, it } from 'vitest';
import { DEFAULT_DETAIL_VISIBILITY, DETAIL_SECTIONS, dayVisibility, normalizeDetailVisibility } from '@/shared/detailVisibility';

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

describe('하루 상세 공개 항목', () => {
  it('하루 상세 키 다섯 개가 있고 기본은 모두 켜짐이다', () => {
    for (const key of ['dayDetail', 'dayTokenComponents', 'dayModels', 'dayClients', 'daySessions'] as const) {
      expect(DETAIL_SECTIONS).toContain(key);
      expect(DEFAULT_DETAIL_VISIBILITY[key]).toBe(true);
    }
    expect(normalizeDetailVisibility({ dayModels: false })).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, dayModels: false });
  });

  it('하루 상세에 적용할 값은 위쪽 항목과 하루 상세 항목이 모두 켜져야 켜진다', () => {
    const v = { ...DEFAULT_DETAIL_VISIBILITY, models: false, daySessions: false, dayDetail: false };
    expect(dayVisibility(v)).toMatchObject({
      models: false,
      sessions: false,
      daily: false,
      clients: true,
      tokenComponents: true,
      cost: true,
      activeTime: true
    });
    expect(dayVisibility({ ...DEFAULT_DETAIL_VISIBILITY, dayTokenComponents: false, dayClients: false })).toMatchObject({
      tokenComponents: false,
      clients: false
    });
    expect(dayVisibility(DEFAULT_DETAIL_VISIBILITY)).toEqual(DEFAULT_DETAIL_VISIBILITY);
    expect(v.models).toBe(false);
    expect(v.sessions).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { beginChange, createSaveTracker, settleChange } from '@/components/admin/edit/visibilitySave';

/** 화면 값을 흉내 낸다. 변경을 시작하면 바로 보이고, 끝났을 때 돌려받은 값이 있으면 바꾼다. */
function screen(initial: Record<'cost' | 'models', boolean>) {
  const tracker = createSaveTracker(initial);
  const shown = { ...initial };
  return {
    shown,
    change(key: 'cost' | 'models', value: boolean) {
      const id = beginChange(tracker, key);
      shown[key] = value;
      return (ok: boolean) => {
        const next = settleChange(tracker, key, id, value, ok);
        if (next !== null) shown[key] = next;
      };
    }
  };
}

describe('공개 설정 저장 되돌리기', () => {
  it('같은 토글의 두 요청이 모두 실패하면 마지막으로 저장된 값으로 돌아간다', () => {
    const s = screen({ cost: true, models: true });
    const first = s.change('cost', false);
    const second = s.change('cost', true);
    first(false);
    expect(s.shown.cost).toBe(true);
    second(false);
    expect(s.shown.cost).toBe(true);

    const third = s.change('cost', false);
    const fourth = s.change('cost', true);
    const fifth = s.change('cost', false);
    third(false);
    fourth(false);
    fifth(false);
    expect(s.shown.cost).toBe(true);
  });

  it('앞 요청이 실패하고 뒤 요청이 성공하면 뒤 값이 남는다', () => {
    const s = screen({ cost: true, models: true });
    const first = s.change('cost', false);
    const second = s.change('cost', true);
    const third = s.change('cost', false);
    first(false);
    second(false);
    third(true);
    expect(s.shown.cost).toBe(false);
  });

  it('앞 요청이 성공하고 뒤 요청이 실패하면 앞 값으로 돌아간다', () => {
    const s = screen({ cost: true, models: true });
    const first = s.change('cost', false);
    const second = s.change('cost', true);
    first(true);
    expect(s.shown.cost).toBe(true);
    second(false);
    expect(s.shown.cost).toBe(false);
  });

  it('다른 토글끼리는 서로 영향을 주지 않는다', () => {
    const s = screen({ cost: true, models: true });
    const cost = s.change('cost', false);
    const models = s.change('models', false);
    cost(false);
    expect(s.shown).toEqual({ cost: true, models: false });
    models(true);
    expect(s.shown).toEqual({ cost: true, models: false });
  });
});

import { describe, expect, it } from 'vitest';
import { slugFieldState } from '@/components/admin/slugField';

describe('slugFieldState', () => {
  it('영문 이름은 자동 주소를 쓰고 입력칸은 닫아 둔다', () => {
    expect(slugFieldState('My App', null)).toEqual({ effective: 'my-app', open: false, needsAddress: false, valid: true });
  });

  it('이름이 비어 있으면 입력칸을 열지 않지만 올바르지 않다', () => {
    const state = slugFieldState('', null);
    expect(state.open).toBe(false);
    expect(state.valid).toBe(false);
  });

  it('한글만 있는 이름은 입력칸을 열고 올바른 주소가 생길 때까지 막는다', () => {
    expect(slugFieldState('토큰통계', null)).toMatchObject({ effective: '', open: true, needsAddress: true, valid: false });
    // 비운 직접 입력은 닫히지 않는다.
    expect(slugFieldState('토큰통계', '')).toMatchObject({ open: true, needsAddress: true, valid: false });
    expect(slugFieldState('토큰통계', '  ')).toMatchObject({ open: true, valid: false });
  });

  it('직접 입력한 주소가 올바르면 통과한다', () => {
    expect(slugFieldState('토큰통계', 'tokens')).toMatchObject({ effective: 'tokens', open: true, needsAddress: false, valid: true });
    expect(slugFieldState('토큰통계', 'Bad Slug').valid).toBe(false);
  });

  it('직접 입력 중에는 이름이 영문이어도 열려 있다', () => {
    expect(slugFieldState('app', 'custom')).toMatchObject({ effective: 'custom', open: true });
  });
});

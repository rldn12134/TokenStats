import { describe, expect, it } from 'vitest';
import { createModelAliasResolver, inferModelAliases, normalizeModelAliases } from '@/shared/modelAliases';

describe('normalizeModelAliases', () => {
  it('잘못된 항목과 자기 자신을 가리키는 별칭을 버린다', () => {
    expect(
      normalizeModelAliases({ opus: 'claude-opus-5-5', ' x ': ' x ', 'Claude.Opus': 'claude-opus', bad: 1, '': 'a' })
    ).toEqual({ opus: 'claude-opus-5-5' });
    expect(normalizeModelAliases(null)).toEqual({});
    expect(normalizeModelAliases(['a'])).toEqual({});
  });
});

describe('inferModelAliases', () => {
  const models = ['claude opus 5.5', 'claude-opus-5-5', 'anthropic/claude-sonnet-5', 'gpt-6 astra'];

  it("'duplicates'는 함께 존재하는 표기만 합친다", () => {
    expect(inferModelAliases(models, 'duplicates')).toEqual({ 'claude opus 5.5': 'claude-opus-5-5' });
  });

  it("'prefix'는 단독 provider/model 표기도 짧은 이름으로 바꾼다", () => {
    expect(inferModelAliases(models, 'prefix')).toEqual({
      'claude opus 5.5': 'claude-opus-5-5',
      'anthropic/claude-sonnet-5': 'claude-sonnet-5'
    });
  });

  it("'off'는 아무것도 추론하지 않는다", () => {
    expect(inferModelAliases(models, 'off')).toEqual({});
  });
});

describe('createModelAliasResolver', () => {
  it('직접 지정한 별칭을 대소문자·구분자와 무관하게 적용한다', () => {
    const resolve = createModelAliasResolver({ opus: 'claude-opus-5-5' }, [], 'off');
    expect(resolve('opus')).toBe('claude-opus-5-5');
    expect(resolve('OPUS')).toBe('claude-opus-5-5');
    expect(resolve('sonnet')).toBe('sonnet');
  });

  it('추론된 별칭 뒤에 직접 지정한 별칭을 이어서 적용한다', () => {
    const resolve = createModelAliasResolver(
      { 'claude-opus-5-5': 'Claude Opus' },
      ['claude opus 5.5', 'claude-opus-5-5'],
      'duplicates'
    );
    expect(resolve('claude opus 5.5')).toBe('Claude Opus');
    expect(resolve('claude-opus-5-5')).toBe('Claude Opus');
  });
});

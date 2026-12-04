import { describe, expect, it } from 'vitest';
import { tokenKindRows } from '@/shared/tokenKinds';

const zero = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  reasoningTokens: 0,
  measuredTokens: 0
};

describe('토큰 종류 행', () => {
  it('입력, 출력, 캐시 읽기, 캐시 쓰기 4가지만 행으로 만들고 그 합을 분모로 쓴다', () => {
    const { rows, total } = tokenKindRows({
      inputTokens: 400,
      outputTokens: 300,
      cacheReadTokens: 250,
      cacheWriteTokens: 50,
      reasoningTokens: 30,
      measuredTokens: 1000
    });

    expect(rows).toEqual([
      { kind: 'input', label: '입력', tokens: 400 },
      { kind: 'output', label: '출력', tokens: 300 },
      { kind: 'cacheRead', label: '캐시 읽기', tokens: 250 },
      { kind: 'cacheWrite', label: '캐시 쓰기', tokens: 50 }
    ]);
    // 추론은 출력에 포함될 수 있어 분모에 넣지 않는다.
    expect(total).toBe(1000);
  });

  it('모두 0이면 합도 0이다', () => {
    expect(tokenKindRows(zero).total).toBe(0);
  });
});

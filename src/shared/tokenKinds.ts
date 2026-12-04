import type { TokenComponents } from './types';

export type TokenKind = 'input' | 'output' | 'cacheRead' | 'cacheWrite';

export interface TokenKindRow {
  kind: TokenKind;
  label: string;
  tokens: number;
}

/**
 * 토큰 구성 막대와 비율에 넣는 4가지 종류와 그 합(비율의 분모).
 * 추론 토큰은 출력에 포함될 수 있어 두 번 세지 않도록 넣지 않는다.
 */
export function tokenKindRows(components: TokenComponents): { rows: TokenKindRow[]; total: number } {
  const rows: TokenKindRow[] = [
    { kind: 'input', label: '입력', tokens: components.inputTokens },
    { kind: 'output', label: '출력', tokens: components.outputTokens },
    { kind: 'cacheRead', label: '캐시 읽기', tokens: components.cacheReadTokens },
    { kind: 'cacheWrite', label: '캐시 쓰기', tokens: components.cacheWriteTokens }
  ];
  return { rows, total: rows.reduce((sum, row) => sum + row.tokens, 0) };
}

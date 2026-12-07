import { modelProvider } from './modelProviders';
import { OTHER_MODEL_LABEL } from './types';

export const MODEL_PALETTE: readonly string[] = [
  '#ff7a45',
  '#ffb35c',
  '#35d0a0',
  '#f4d35e',
  '#5ab8ff',
  '#f472b6',
  '#a3e635',
  '#22d3ee',
  '#fb923c',
  '#c084fc'
];

export const OTHER_MODEL_COLOR = '#8a7dff';

export const TOKEN_KIND_COLORS = {
  input: '#3b8bff',
  output: '#35d0a0',
  cacheRead: '#e86fa0',
  cacheWrite: '#f2b23e',
  reasoning: '#b9bec8'
} as const;

/** FNV-1a 32비트 해시. */
function hashName(name: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i += 1) {
    hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

/**
 * 모델 이름만으로 색을 정해, 화면과 기간이 바뀌어도 같은 색을 유지한다.
 * 제공사를 알면 제공사 색, 모르면 이름 해시로 팔레트에서 고른다.
 */
export function modelColor(name: string, theme: 'dark' | 'light' = 'dark'): string {
  if (name === OTHER_MODEL_LABEL) return OTHER_MODEL_COLOR;
  return modelProvider(name)?.color[theme] ?? MODEL_PALETTE[hashName(name) % MODEL_PALETTE.length];
}

/**
 * 웹 화면용 모델 색. 제공사 색이 테마마다 다르면(OpenAI) 현재 color-scheme을 따르는 light-dark(라이트, 다크)를 준다.
 * CSS 함수가 들어갈 수 있으므로 SVG에는 프레젠테이션 속성이 아니라 style로 넣는다.
 */
export function modelCssColor(name: string): string {
  const provider = name === OTHER_MODEL_LABEL ? null : modelProvider(name);
  if (provider && provider.color.dark !== provider.color.light) return `light-dark(${provider.color.light}, ${provider.color.dark})`;
  return modelColor(name);
}

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/app/globals.css', 'utf8');
const block = (selector: string) => {
  const start = css.indexOf(selector);
  expect(start, selector).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
};

describe('라이트 팔레트 CSS', () => {
  const LIGHT = {
    '--color-background': '#f5f6f8',
    '--color-panel': '#ffffff',
    '--color-panel-2': '#f0f2f5',
    '--color-border': '#e2e5ea',
    '--color-line-strong': '#d2d7de',
    '--color-foreground': '#111418',
    '--color-dim': '#5a616d',
    '--color-faint': '#8a909b',
    '--color-primary-bright': '#1d5fd6',
    '--color-destructive': '#e11d48',
    '--contrib-0': '#ebedf0',
    '--contrib-5': '#1550c0'
  };

  it("html[data-theme='light']가 주요 토큰과 잔디 색을 덮어쓴다", () => {
    const light = block("html[data-theme='light']");
    for (const [name, value] of Object.entries(LIGHT)) expect(light).toContain(`${name}: ${value}`);
    expect(light).toContain('color-scheme: light');
  });

  it('스크립트가 없을 때만 OS 라이트 설정을 따른다', () => {
    expect(css).toMatch(/@media \(prefers-color-scheme: light\) \{\s*html:not\(\[data-theme\]\) \{/);
    const fallback = block('html:not([data-theme])');
    for (const [name, value] of Object.entries(LIGHT)) expect(fallback).toContain(`${name}: ${value}`);
  });

  it('테마 전환 페이드는 동작 줄이기가 아닐 때만 색 속성에 건다', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*html\.theme-switching/);
    const fade = block('html.theme-switching');
    expect(fade).toMatch(/transition-property:[^;]*background-color/);
    expect(fade).not.toMatch(/transition-property:[^;]*(transform|translate|opacity)/);
    expect(fade).toContain('200ms');
  });
});

describe('시작 스크립트 적용', () => {
  it('layout이 head에 시작 스크립트를 넣고 하이드레이션 경고를 끈다', () => {
    const layout = readFileSync('src/app/layout.tsx', 'utf8');
    expect(layout).toContain('THEME_INIT_SCRIPT');
    expect(layout).toContain('suppressHydrationWarning');
    expect(layout).toMatch(/<head>[\s\S]*<script[\s\S]*<\/head>/);
  });
});

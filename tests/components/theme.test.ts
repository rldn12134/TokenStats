import { globSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ContributionGraph } from '@/components/charts/ContributionGraph';
import { MiniHeatmap } from '@/components/charts/MiniHeatmap';
import { ModelMark } from '@/components/ModelMark';
import { modelCssColor } from '@/shared/modelColors';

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

describe('직접 적힌 다크 색 정리', () => {
  it('컴포넌트에 다크 전용 색이 남아 있지 않다', () => {
    const banned = ['#5f6570', '#14171c', '#1a1d24', '#272b33', '#1b1e24', 'bg-black/55', 'bg-black/70', "'#fff'", '"#fff"', '#35d0a0'];
    for (const file of globSync('src/components/**/*.tsx')) {
      const source = readFileSync(file, 'utf8');
      for (const color of banned) expect(source, `${file}: ${color}`).not.toContain(color);
    }
  });

  it('잔디 칸은 CSS 변수 색을 style로 받는다', () => {
    const daily = [
      { date: '2026-12-01', tokens: 10 },
      { date: '2026-12-02', tokens: 100 }
    ];
    const flat = renderToStaticMarkup(
      createElement(ContributionGraph, { daily, todayKey: '2026-12-02', mode: '2d', selectedDate: null, weeks: 2 })
    );
    expect(flat).toContain('fill:var(--contrib-5)');
    expect(flat).not.toMatch(/fill="var\(/);
    const sky = renderToStaticMarkup(
      createElement(ContributionGraph, { daily, todayKey: '2026-12-02', mode: '3d', selectedDate: '2026-12-02', weeks: 2 })
    );
    expect(sky).toContain('color-mix(in srgb, var(--contrib-5) 55%, black)');
    expect(sky).toContain('stroke-foreground');
    const mini = renderToStaticMarkup(createElement(MiniHeatmap, { daily, todayKey: '2026-12-02', weeks: 2 }));
    expect(mini).toContain('background:var(--contrib-5)');
  });

  it('OpenAI 마크는 테마에 따라 색이 바뀐다', () => {
    expect(modelCssColor('gpt-5')).toBe('light-dark(#d4d8de, #3b4049)');
    expect(modelCssColor('claude-opus-4')).toBe('#d97757');
    const mark = renderToStaticMarkup(createElement(ModelMark, { name: 'gpt-5' }));
    expect(mark).toContain('fill:light-dark(#d4d8de, #3b4049)');
  });
});

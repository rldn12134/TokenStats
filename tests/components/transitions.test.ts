import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PageTransition } from '@/components/motion/PageTransition';
import { projectIconTransitionName, projectNameTransitionName } from '@/shared/transitionNames';

describe('페이지 전환', () => {
  it('이어짐 이름은 슬러그로 만들고 CSS에 안전한 문자만 쓴다', () => {
    expect(projectIconTransitionName('token-stats')).toBe('project-icon-token-stats');
    expect(projectNameTransitionName('app')).toBe('project-name-app');
    expect(projectIconTransitionName('a.b c')).toBe('project-icon-a_b_c');
  });

  it('전환 CSS가 퇴장·등장·머리글 고정·클릭 통과·동작 줄이기 규칙을 갖는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    for (const s of [
      '::view-transition-old(.page-exit)',
      '::view-transition-new(.page-enter)',
      '::view-transition-group(.morph)',
      '::view-transition-new(.tab-swap)',
      '::view-transition-group(site-header)',
      'pointer-events: none'
    ])
      expect(css).toContain(s);
    expect(css).toMatch(/::view-transition \{\s*pointer-events: none;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*::view-transition-group\(\*\)[\s\S]*animation-duration: 0s/);
  });

  it('페이지 전환 감싸기는 내용을 그대로 렌더링한다', () => {
    expect(renderToStaticMarkup(createElement(PageTransition, null, createElement('p', null, '내용')))).toContain('<p>내용</p>');
  });
});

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
      '::view-transition-group(site-header)'
    ])
      expect(css).toContain(s);
    expect(css).toMatch(/::view-transition \{\s*pointer-events: none;/);
    // 이어짐 그룹이 나중에 붙는 새 화면·목록 그룹에 가려지지 않아야 한다. 머리글(100)보다는 아래다.
    expect(css).toMatch(/::view-transition-group\(\.morph\) \{[^}]*z-index: 1;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*::view-transition-group\(\*\)[\s\S]*animation-duration: 0s/);
  });

  it('가림막은 동작 줄이기에서 숨는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\[data-slot='reveal-mask'\][\s\S]*display: none/);
    expect(css).toMatch(/@keyframes reveal-mask \{[\s\S]*translateX\(calc\(100% \+ 48px\)\)/);
    expect(css).toContain('--animate-reveal-mask: reveal-mask 900ms cubic-bezier(0.2, 0.7, 0.2, 1) both;');
    expect(css).not.toMatch(/@keyframes (cell-in|reveal-x)/);
    expect(css).not.toMatch(/cell-in|reveal-x/);
  });

  it('페이지 전환 감싸기는 내용을 그대로 렌더링한다', () => {
    expect(renderToStaticMarkup(createElement(PageTransition, null, createElement('p', null, '내용')))).toContain('<p>내용</p>');
  });
});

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
      '::view-transition-group(site-header)'
    ])
      expect(css).toContain(s);
    expect(css).toMatch(/::view-transition \{\s*pointer-events: none;/);
    expect(css).not.toContain('admin-tabs');
    expect(css).not.toContain('tab-swap');
    // 이어짐 그룹이 나중에 붙는 새 화면·목록 그룹에 가려지지 않아야 한다. 머리글(100)보다는 아래다.
    expect(css).toMatch(/::view-transition-group\(\.morph\) \{[^}]*z-index: 1;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*::view-transition-group\(\*\)[\s\S]*animation-duration: 0s/);
  });

  it('관리자 공통 머리는 머리글처럼 고정해 이전 스냅숏이 겹쳐 보이지 않는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(/::view-transition-group\(admin-chrome\) \{\s*animation: none;/);
    expect(css).toMatch(/::view-transition-old\(admin-chrome\) \{\s*display: none;/);
    expect(css).toMatch(/::view-transition-new\(admin-chrome\) \{\s*animation: none;/);
    const chrome = readFileSync('src/components/admin/AdminChrome.tsx', 'utf8');
    expect(chrome).toContain("viewTransitionName: 'admin-chrome'");
  });

  it('관리자 화면에 들어오고 나갈 때 공통 머리는 화면의 나머지와 함께 사라지고 나타난다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(/::view-transition-old\(admin-chrome\):only-child \{\s*display: block;\s*animation: 150ms [^;]*view-fade-out;/);
    expect(css).toMatch(/::view-transition-new\(admin-chrome\):only-child \{\s*animation: 250ms [^;]*150ms both view-rise-in;/);
  });

  it('프로젝트 수정 머리글과 메뉴는 고정하고, 메뉴 방향과 섹션 전환 규칙을 갖는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    for (const name of ['admin-project-header', 'admin-project-nav']) {
      expect(css).toMatch(new RegExp(`::view-transition-group\\(${name}\\) \\{\\s*animation: none;`));
      expect(css).toMatch(new RegExp(`::view-transition-old\\(${name}\\) \\{\\s*display: none;`));
      expect(css).toMatch(new RegExp(`::view-transition-new\\(${name}\\) \\{\\s*animation: none;`));
      expect(css).toMatch(new RegExp(`::view-transition-old\\(${name}\\):only-child \\{\\s*display: block;\\s*animation: 150ms [^;]*view-fade-out;`));
    }
    // 머리글 안의 아이콘·이름은 제자리로 이어지므로, 머리글의 나머지(주소·배지·목록 링크)는 미끄러지지 않고 페이드만 한다.
    expect(css).toMatch(/::view-transition-new\(admin-project-header\):only-child \{\s*animation: 200ms [^;]*200ms both view-fade-in;/);
    expect(css).toMatch(/::view-transition-new\(admin-project-nav\):only-child \{\s*animation: 250ms [^;]*150ms both view-rise-in;/);
    for (const s of [
      '::view-transition-new(.menu-enter-up)',
      '::view-transition-new(.menu-enter-down)',
      '::view-transition-old(.menu-exit-up)',
      '::view-transition-old(.menu-exit-down)',
      '::view-transition-new(.section-enter)',
      '::view-transition-old(.section-exit)'
    ])
      expect(css).toContain(s);
  });

  it('대화상자는 열릴 때와 닫힐 때 서로 다른 애니메이션을 쓴다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toContain('@keyframes dialog-in');
    expect(css).toContain('@keyframes dialog-out');
    expect(css).toContain('--animate-fade-out');
    const dialog = readFileSync('src/components/ui/dialog.tsx', 'utf8');
    expect(dialog).toContain('data-[state=closed]:animate-dialog-out');
    expect(dialog).toContain('data-[state=closed]:animate-fade-out');
  });

  it('가림막은 동작 줄이기에서 숨는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\[data-slot='reveal-mask'\]\s*\{\s*display:\s*none/);
    expect(css).toMatch(/@keyframes reveal-mask \{[\s\S]*translateX\(calc\(100% \+ 48px\)\)/);
    expect(css).toContain('--animate-reveal-mask: reveal-mask 900ms cubic-bezier(0.2, 0.7, 0.2, 1) both;');
    expect(css).not.toMatch(/@keyframes (cell-in|reveal-x)/);
    expect(css).not.toMatch(/cell-in|reveal-x/);
  });

  it('아이콘·이름이 이어지는 이동에서는 새 화면이 미끄러지지 않고 페이드만 하며, 이어짐은 끝에서 오래 기어가지 않는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    // 새 화면은 이어짐(400ms)이 끝날 때 함께 다 나타나도록 늦게 시작한다. 움직이는 이름이 아직 오지 않은 주소 위를 지나가지 않게 한다.
    expect(css).toMatch(/::view-transition-new\(\.page-fade-enter\) \{\s*animation: 200ms [^;]*200ms both view-fade-in;/);
    const morph = css.match(/::view-transition-group\(\.morph\) \{[^}]*\}/)?.[0] ?? '';
    expect(morph).not.toContain('cubic-bezier(0.2, 0.7, 0.2, 1)');
    expect(readFileSync('src/components/motion/PageTransition.tsx', 'utf8')).toMatch(/\[PROJECT_MORPH_TRANSITION\]: 'page-fade-enter'/);
    expect(readFileSync('src/shared/transitionNames.ts', 'utf8')).toContain("PROJECT_MORPH_TRANSITION = 'project-morph'");
    for (const file of ['src/components/home/ProjectCard.tsx', 'src/components/admin/edit/ProjectEditShell.tsx']) {
      expect(readFileSync(file, 'utf8'), file).toMatch(/transitionTypes=\{\[PROJECT_MORPH_TRANSITION\]\}/);
    }
  });

  it('이름 이어짐은 글자를 늘이지 않고 비율대로 키우며, 옛 글자와 새 글자를 초반에 바꿔 겹쳐 흐리지 않는다', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toMatch(/::view-transition-old\(\.morph-text\),\s*::view-transition-new\(\.morph-text\) \{[^}]*height: 100%;[^}]*width: auto;/);
    expect(css).toMatch(/::view-transition-old\(\.morph-text\) \{\s*animation: 160ms [^;]*both view-fade-out;/);
    expect(css).toMatch(/::view-transition-new\(\.morph-text\) \{\s*animation: 240ms [^;]*both view-fade-in;/);
    for (const file of ['src/components/home/ProjectCard.tsx', 'src/components/admin/edit/ProjectEditShell.tsx', 'src/components/project/ProjectHero.tsx']) {
      const src = readFileSync(file, 'utf8');
      expect(src, file).toMatch(/name=\{projectNameTransitionName\([^)]*\)\} share="morph morph-text"/);
      expect(src, file).toMatch(/name=\{projectIconTransitionName\([^)]*\)\} share="morph"/);
    }
  });

  it('페이지 전환 감싸기는 내용을 그대로 렌더링한다', () => {
    expect(renderToStaticMarkup(createElement(PageTransition, null, createElement('p', null, '내용')))).toContain('<p>내용</p>');
  });
});

import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { useIntroPhase } from '@/components/motion/useIntroPhase';
import { usePrefersReducedMotion } from '@/components/motion/usePrefersReducedMotion';
import { ProjectIcon } from '@/components/ProjectIcon';

describe('대표 이미지', () => {
  it('대표 이미지가 있으면 버전이 붙은 주소로 이미지를 그린다', () => {
    const html = renderToStaticMarkup(createElement(ProjectIcon, { name: 'App', slug: 'app', iconUpdatedAt: '2026-12-04T00:00:00.000Z' }));
    expect(html).toContain('src="/api/projects/app/icon?v=2026-12-04T00%3A00%3A00.000Z"');
    expect(html).toContain('alt="App 대표 이미지"');
    expect(html).toContain('width="48"');
    expect(html).toContain('height="48"');
    expect(html).toContain('border-radius:12px');
  });

  it('대표 이미지가 없으면 첫 글자 타일을 그린다', () => {
    const html = renderToStaticMarkup(createElement(ProjectIcon, { name: '토큰 앱', slug: 't', iconUpdatedAt: null }));
    expect(html).not.toContain('<img');
    expect(html).toContain('>토<');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('linear-gradient(135deg,var(--icon-tile-from),var(--icon-tile-to))');
  });

  it('앞 공백을 버리고 첫 글자를 대문자로 보여주며 크기에 맞춰 모서리를 둥글린다', () => {
    const html = renderToStaticMarkup(
      createElement(ProjectIcon, { name: '  app', slug: 'app', iconUpdatedAt: null, size: 52, className: 'extra-class' })
    );
    expect(html).toContain('>A<');
    expect(html).toContain('border-radius:13px');
    expect(html).toContain('extra-class');
  });

  it('이름이 비어 있으면 물음표를 보여준다', () => {
    const html = renderToStaticMarkup(createElement(ProjectIcon, { name: '   ', slug: 'x', iconUpdatedAt: null }));
    expect(html).toContain('>?<');
  });
});

describe('모션', () => {
  it('숫자는 서버 렌더에서 최종 값으로 보인다', () => {
    const html = renderToStaticMarkup(createElement(AnimatedNumber, { value: 1234, format: String, animateOnMount: true }));
    expect(html).toContain('1234');
    expect(html).toContain('title="1234"');
    expect(html).toContain('tabular-nums');
  });

  it('소수 값은 반올림하지 않고 그대로 보여준다', () => {
    const html = renderToStaticMarkup(createElement(AnimatedNumber, { value: 12.34, format: (n: number) => n.toFixed(2), animateOnMount: true }));
    expect(html).toContain('title="12.34"');
    expect(html).toContain('>12.34<');
  });

  it('서버 렌더에서 진입 연출은 켜져 있고 동작 줄이기는 꺼져 있다', () => {
    function Probe() {
      return createElement('span', null, `${useIntroPhase()}/${usePrefersReducedMotion()}`);
    }
    expect(renderToStaticMarkup(createElement(Probe))).toBe('<span>true/false</span>');
  });
});

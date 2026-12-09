import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppLink } from '@/components/nav/AppLink';
import { NavigationProgress } from '@/components/nav/NavigationProgress';
import { SiteHeader } from '@/components/SiteHeader';
import { clearLinkPending, isNavigationPending, setLinkPending, subscribeNavigationPending } from '@/lib/navigationPending';

describe('링크 대기 상태 저장소', () => {
  beforeEach(() => {
    clearLinkPending('a');
    clearLinkPending('b');
  });

  it('하나라도 대기 중이면 true이고 모두 끝나면 false다', () => {
    setLinkPending('a', true);
    setLinkPending('b', true);
    expect(isNavigationPending()).toBe(true);
    setLinkPending('a', false);
    expect(isNavigationPending()).toBe(true);
    setLinkPending('b', false);
    expect(isNavigationPending()).toBe(false);
  });

  it('언마운트로 지운 항목은 대기 상태에서 빠진다', () => {
    setLinkPending('a', true);
    clearLinkPending('a');
    expect(isNavigationPending()).toBe(false);
  });

  it('값이 바뀔 때만 구독자에게 알린다', () => {
    const listener = vi.fn();
    const off = subscribeNavigationPending(listener);
    setLinkPending('a', true);
    setLinkPending('a', true);
    setLinkPending('a', false);
    expect(listener).toHaveBeenCalledTimes(2);
    off();
  });

  it('대기 중인 항목을 지우면 구독자에게 알리고, 구독을 끊으면 더 알리지 않는다', () => {
    const listener = vi.fn();
    const off = subscribeNavigationPending(listener);
    clearLinkPending('a');
    setLinkPending('a', true);
    clearLinkPending('a');
    expect(listener).toHaveBeenCalledTimes(2);
    off();
    setLinkPending('a', true);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('링크와 진행 막대', () => {
  it('AppLink는 링크 주소를 그대로 렌더링한다', () => {
    const html = renderToStaticMarkup(createElement(AppLink, { href: '/p/app', className: 'x' }, '앱'));

    expect(html).toContain('href="/p/app"');
    expect(html).toContain('>앱');
  });

  it('진행 막대는 처음에 숨어 있다', () => {
    const html = renderToStaticMarkup(createElement(NavigationProgress));

    expect(html).toContain('data-state="idle"');
    expect(html).toContain('aria-hidden="true"');
  });

  it('머리글 안에 진행 막대를 둔다', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader));

    expect(html).toMatch(/data-slot="navigation-progress"[^>]*><\/div><\/header>$/);
  });

  it('머리글 제목 앞에 3×3 브랜드 마크를 둔다', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader));

    expect(html).toMatch(/<svg[^>]*data-slot="brand-mark"[^>]*aria-hidden="true"/);
    const mark = html.match(/<svg[^>]*data-slot="brand-mark".*?<\/svg>/)?.[0] ?? '';
    expect(mark.match(/<rect /g)).toHaveLength(9);
    expect(html).toContain('fill:light-dark(#2f7bff, #3b8bff)');
    expect(html).toContain('fill:light-dark(#cfe0ff, #0c2650)');
    expect(html).not.toContain('bg-linear-135');
  });
});

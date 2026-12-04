import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented';
import { Select, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

describe('UI 기본 컴포넌트', () => {
  it('버튼 변형, 데이터 슬롯, 비활성 상태, 사용자 클래스를 렌더링한다', () => {
    const html = renderToStaticMarkup(
      createElement(Button, { variant: 'outline', disabled: true, className: 'extra-class' }, '동기화')
    );

    expect(html).toContain('data-slot="button"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('border');
    expect(html).toContain('extra-class');
    expect(html).toContain('동기화');
  });

  it('카드 영역을 안정적인 데이터 슬롯으로 렌더링한다', () => {
    const html = renderToStaticMarkup(
      createElement(
        Card,
        { className: 'metric-card' },
        createElement(CardTitle, null, '토큰'),
        createElement(CardContent, null, '1.2M')
      )
    );

    expect(html).toContain('data-slot="card"');
    expect(html).toContain('data-slot="card-title"');
    expect(html).toContain('data-slot="card-content"');
    expect(html).toContain('metric-card');
  });

  it('입력창과 배지를 슬롯과 변형 정보와 함께 렌더링한다', () => {
    const inputHtml = renderToStaticMarkup(createElement(Input, { 'aria-label': '프로젝트 이름', className: 'name-input' }));
    const badgeHtml = renderToStaticMarkup(createElement(Badge, { variant: 'secondary' }, '공개'));

    expect(inputHtml).toContain('data-slot="input"');
    expect(inputHtml).toContain('name-input');
    expect(badgeHtml).toContain('data-slot="badge"');
    expect(badgeHtml).toContain('공개');
  });

  it('선택 트리거를 안정적인 데이터 슬롯으로 렌더링한다', () => {
    const html = renderToStaticMarkup(
      createElement(Select, null, createElement(SelectTrigger, null, createElement(SelectValue, { placeholder: '기간' })))
    );

    expect(html).toContain('data-slot="select-trigger"');
    expect(html).toContain('기간');
  });

  it('탭, 스위치, 세그먼트 컨트롤을 데이터 슬롯과 상태로 렌더링한다', () => {
    const tabs = renderToStaticMarkup(createElement(Tabs, { value: 'a' },
      createElement(TabsList, null, createElement(TabsTrigger, { value: 'a' }, '프로젝트'))));
    expect(tabs).toContain('data-slot="tabs-trigger"');
    expect(tabs).toContain('aria-selected="true"');
    const sw = renderToStaticMarkup(createElement(Switch, { checked: true, 'aria-label': '공개' }));
    expect(sw).toContain('role="switch"');
    expect(sw).toContain('aria-checked="true"');
    const seg = renderToStaticMarkup(createElement(SegmentedControl, {
      value: 'b', 'aria-label': '기간',
      options: [{ value: 'a', label: '오늘' }, { value: 'b', label: '전체 기간', href: '/?period=allTime' }]
    }));
    expect(seg).toContain('href="/?period=allTime"');
    expect(seg.match(/data-state="on"/g)).toHaveLength(1);
  });
});

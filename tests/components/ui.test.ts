import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue } from '@/components/ui/select';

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
});

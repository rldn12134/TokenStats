import { ViewTransition, type ReactNode } from 'react';

/**
 * 페이지 내용의 퇴장·등장 전환. 레이아웃은 이동해도 남아 enter/exit가 일어나지 않으므로 각 page.tsx에서 감싼다.
 * 같은 페이지 안의 갱신(검색 파라미터 변경, 새로 고침)에는 움직이지 않는다.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}

import { ViewTransition, type ReactNode } from 'react';
import { PROJECT_MORPH_TRANSITION } from '@/shared/transitionNames';

/**
 * 페이지 내용의 퇴장·등장 전환. 레이아웃은 이동해도 남아 enter/exit가 일어나지 않으므로 각 page.tsx에서 감싼다.
 * 같은 페이지 안의 갱신(검색 파라미터 변경, 새로 고침)에는 움직이지 않는다.
 * 아이콘·이름이 이어지는 이동에서는 새 화면이 올라오지 않고 페이드만 한다. 이어지는 요소는 제자리로 가는데
 * 주변 내용만 올라오면 끝에서 둘이 따로 노는 것처럼 보인다.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ [PROJECT_MORPH_TRANSITION]: 'page-fade-enter', default: 'page-enter' }}
      exit="page-exit"
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

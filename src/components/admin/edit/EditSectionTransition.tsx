import { ViewTransition, type ReactNode } from 'react';

/**
 * 수정 페이지 내용의 전환. 메뉴에서 아래 항목으로 가면 내용이 위로 빠지고 아래에서 올라오며, 위 항목으로 가면 반대다.
 * 레이아웃은 이동해도 남으므로 각 수정 페이지에서 감싼다.
 */
export function EditSectionTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ 'admin-menu-down': 'menu-enter-up', 'admin-menu-up': 'menu-enter-down', default: 'section-enter' }}
      exit={{ 'admin-menu-down': 'menu-exit-up', 'admin-menu-up': 'menu-exit-down', default: 'section-exit' }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

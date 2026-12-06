import { createElement, type ReactElement } from 'react';
import { AppRouterContext, type AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

const noop = () => {};

const fakeRouter: AppRouterInstance = {
  push: noop,
  replace: noop,
  refresh: noop,
  back: noop,
  forward: noop,
  prefetch: noop,
  bfcacheId: 'test'
};

/** `useRouter`를 쓰는 컴포넌트를 정적 마크업으로 그릴 때 App Router 대신 아무것도 하지 않는 라우터를 넣는다. */
export function withRouter(element: ReactElement): ReactElement {
  return createElement(AppRouterContext.Provider, { value: fakeRouter }, element);
}

# 페이지 전환과 진입 연출 개선 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**목표:** 링크를 누른 순간 반응이 보이고, 페이지·관리자 탭이 부드럽게 전환되며, 상세·홈 진입 연출이 hydration 중에도 끊기지 않게 한다.

**구조:** 링크 대기 상태를 작은 전역 저장소에 모아 머리글 아래 진행 막대로 보여준다. React 19.3 `<ViewTransition>`으로 페이지 enter/exit, 카드→상세 이어짐(공유 이름), 관리자 탭 교차 전환을 만든다. SVG 칸·clip-path 진입 연출을 HTML 가림막 한 장의 `transform` 애니메이션으로 바꾼다.

**기술 스택:** Next.js 16.5 App Router, React 19.3.1(`ViewTransition`, `startTransition`), `next/link`의 `useLinkStatus`, Tailwind CSS 4, vitest(node, `renderToStaticMarkup`).

**설계 문서:** `docs/superpowers/specs/2026-12-04-page-transitions-design.md`. 실행자는 이 계획과 설계 문서를 둘 다 읽는다. API는 `node_modules/next/dist/docs/app/guides/view-transitions.md`, `api-reference/functions/use-link-status.md`, `api-reference/components/link.md`(`transitionTypes`)를 따른다.

**작업 위치:** worktree `/home/ubuntu/.local/share/opencode/worktree/0a9e6f/shadcn-ui-refresh`(detached HEAD, `0426fe0` 위). node는 `$HOME/.nvm/versions/node/v24.19.0/bin`에 있다(PATH에 없으면 앞에 붙인다).

## 전체 제약

- 사람이 읽는 문구(주석, `describe`/`it`, 커밋 메시지)는 한국어. 식별자는 영어. 커밋 형식은 `기능: …`, `화면 개선: …`, `수정: …`, `테스트: …`.
- 애니메이션 라이브러리를 추가하지 않는다.
- `next.config.ts`의 `agentRules: false`, `experimental.agentUpgrade: false` 유지, 루트에 `AGENTS.md`가 생기면 안 된다.
- 시간 값: 진행 막대 표시 지연 120ms, 페이지 퇴장 150ms, 페이지 등장 250ms(퇴장 뒤 시작, 8px 아래에서 올라옴), 카드→상세 이어짐 400ms, 관리자 탭 교차 전환 250ms, 잔디 가림막 약 900ms, 차트 가림막 약 1100ms. 진입 연출 전체는 1.2초 안.
- 곡선: 기존 `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- `prefers-reduced-motion: reduce`이면 View Transitions 애니메이션 시간 0, 가림막은 처음부터 보이지 않음, 진행 막대는 움직이지 않음. 기존 전역 규칙은 유지한다.
- 기존 동작 유지: 기간·화폐 선택(`tokenstats:currency`), 비공개 접근 제한, 관리자 전용 필드 숨김, 진입 연출 한 번(기간·2D/3D 변경 시 다시 재생하지 않음), 관리자 `?tab=` 기록.
- 검증: `npm test`, `npm run lint`, `npm run build` 모두 통과.

## 리뷰 집중 항목

1. **동작 줄이기에서 가림막이 남아 내용을 가리는 경우:** 애니메이션이 꺼지면 가림막이 그대로 덮을 수 있다. 가림막은 `prefers-reduced-motion: reduce`에서 `display: none`이어야 한다. Task 3에 CSS 테스트가 있고 Task 4에서 브라우저로 확인한다.
2. **진행 막대가 멈춰 남는 경우:** 이동 중 링크가 사라지거나(언마운트) 같은 주소를 다시 누를 때 대기 상태가 해제되지 않으면 막대가 계속 보인다. 저장소는 언마운트 시 자기 항목을 지워야 한다. Task 1에 테스트가 있다.
3. **이어짐 이름이 한 화면에 두 번 나오는 경우:** 같은 `name`이 한 화면에 둘이면 View Transition이 실패한다. 상세 페이지에서 대표 이미지는 머리말에만 이름을 갖고, 관리자 표의 아이콘에는 이름을 주지 않는다. 정적 렌더로는 이름이 보이지 않아 Task 4에서 브라우저로 확인한다.
4. **전환 중 클릭이 먹히지 않는 경우:** `::view-transition { pointer-events: none; }`가 있어야 한다. Task 2에 CSS 테스트가 있다.
5. **진입 연출이 두 번 재생되는 경우:** 카드→상세 이동 뒤 상세의 가림막과 카운트업은 한 번만 재생돼야 하고, 기간이나 2D/3D를 바꿔도 다시 나오면 안 된다. 기존 `intro` 조건을 그대로 쓴다. Task 3과 Task 4에서 확인한다.

---

### Task 1: 링크 대기 상태와 진행 막대

**Files:**
- Create: `src/lib/navigationPending.ts`, `src/components/nav/AppLink.tsx`, `src/components/nav/LinkPendingReporter.tsx`, `src/components/nav/NavigationProgress.tsx`
- Modify: `src/components/SiteHeader.tsx`, `src/components/home/ProjectCard.tsx`, `src/components/ui/segmented.tsx`(href 방식), `src/app/page.tsx`(빈 화면의 관리자 링크), 관리자 표의 "보기" 링크(`src/components/admin/ProjectListTab.tsx`), `src/app/globals.css`
- Test: `tests/components/navigation.test.ts`

**Interfaces:**
- Produces (`src/lib/navigationPending.ts`, React 비의존 순수 모듈):
  - `setLinkPending(id: string, pending: boolean): void`
  - `clearLinkPending(id: string): void`
  - `isNavigationPending(): boolean` — 하나라도 대기 중이면 true
  - `subscribeNavigationPending(listener: () => void): () => void`
- Produces: `LinkPendingReporter()`(`'use client'`, `useLinkStatus()`의 `pending`을 `useId()` 키로 저장소에 알리고, 언마운트 시 `clearLinkPending`). 아무것도 그리지 않는다(`null`).
- Produces: `AppLink(props: React.ComponentProps<typeof Link>)` — `next/link`의 `Link`를 그대로 렌더링하고 children 뒤에 `<LinkPendingReporter />`를 붙인다. `'use client'`가 아니어서 서버 컴포넌트에서도 쓴다.
- Produces: `NavigationProgress()`(`'use client'`) — `useSyncExternalStore`로 대기 상태를 구독한다. 상태는 `idle | waiting | loading | done`.
  - 대기가 120ms 넘게 이어지면 `loading`: 2px 파란 막대(`bg-primary`, 그림자 `0 0 8px rgba(47,123,255,.6)`)가 `scaleX(0)`에서 `scaleX(0.85)`로 약 8초에 걸쳐 느려지며 찬다.
  - 대기가 끝나면 `done`: 200ms에 `scaleX(1)`, 이어서 200ms에 `opacity 0`, 그 뒤 `idle`.
  - 120ms 안에 끝나면 아무것도 보이지 않는다.
  - `transform`과 `opacity`만 바꾸고, `data-state` 속성에 상태를 담는다. `aria-hidden`.
- `SiteHeader`: 머리글 맨 아래에 절대 위치로 `NavigationProgress`를 둔다. 머리글 링크 3개를 `AppLink`로 바꾼다.

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/components/navigation.test.ts`)

```ts
describe('링크 대기 상태 저장소', () => {
  beforeEach(() => { clearLinkPending('a'); clearLinkPending('b'); });
  it('하나라도 대기 중이면 true이고 모두 끝나면 false다', () => {
    setLinkPending('a', true); setLinkPending('b', true);
    expect(isNavigationPending()).toBe(true);
    setLinkPending('a', false);
    expect(isNavigationPending()).toBe(true);
    setLinkPending('b', false);
    expect(isNavigationPending()).toBe(false);
  });
  it('언마운트로 지운 항목은 대기 상태에서 빠진다', () => {   // 리뷰 집중 2
    setLinkPending('a', true);
    clearLinkPending('a');
    expect(isNavigationPending()).toBe(false);
  });
  it('값이 바뀔 때만 구독자에게 알린다', () => {
    const listener = vi.fn();
    const off = subscribeNavigationPending(listener);
    setLinkPending('a', true); setLinkPending('a', true); setLinkPending('a', false);
    expect(listener).toHaveBeenCalledTimes(2);
    off();
  });
});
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
```

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/navigation.test.ts`, 모듈이 없어 FAIL.
- [ ] **Step 3: 구현** — 위 인터페이스대로 만든다. 상태 전이 타이머는 effect 안에서만 쓰고 정리한다. 앱의 내부 `next/link` 사용처(위 Modify 목록)를 `AppLink`로 바꾼다(`grep -rn "from 'next/link'" src`로 확인, `SegmentedControl`은 `href`가 있을 때만). `globals.css`에 동작 줄이기 시 막대의 `transition: none`은 기존 전역 규칙으로 충분한지 확인한다.
- [ ] **Step 4: 통과 확인** — `npx vitest run && npm run lint`
- [ ] **Step 5: 커밋** — `기능: 링크를 누르면 머리글 아래에 진행 막대 표시`

---

### Task 2: 페이지 전환, 카드→상세 이어짐, 관리자 탭 교차 전환

**Files:**
- Create: `src/components/motion/PageTransition.tsx`, `src/shared/transitionNames.ts`
- Modify: `src/app/page.tsx`, `src/app/p/[slug]/page.tsx`, `src/app/admin/page.tsx`, `src/components/SiteHeader.tsx`, `src/components/home/ProjectCard.tsx`, `src/components/home/ProjectGrid.tsx`, `src/components/project/ProjectHero.tsx`, `src/components/admin/AdminDashboard.tsx`, `src/app/globals.css`
- Test: `tests/components/transitions.test.ts`

**Interfaces:**
- Consumes: Task 1의 `AppLink`(카드 링크).
- Produces (`src/shared/transitionNames.ts`): `projectIconTransitionName(slug: string): string` → `` `project-icon-${slug}` ``, `projectNameTransitionName(slug: string): string` → `` `project-name-${slug}` ``. 슬러그의 영문·숫자·`-`·`_` 밖의 문자는 `_`로 바꾼다(CSS 식별자로 안전하게).
- Produces: `PageTransition({ children })` — `<ViewTransition enter="page-enter" exit="page-exit" default="none">`로 감싼다. 서버 컴포넌트에서 쓴다.
- 세 `page.tsx`의 반환 내용 전체(비공개 게이트, 로그인 화면 포함)를 `PageTransition`으로 감싼다. 레이아웃에는 넣지 않는다.
- `ProjectCard`의 `ProjectIcon`과 이름 `h2`, `ProjectHero`의 `ProjectIcon`과 `h1`을 각각 `<ViewTransition name={…} share="morph" default="none">`로 감싼다. 관리자 표와 다른 곳의 아이콘은 감싸지 않는다(리뷰 집중 3).
- `ProjectGrid`: 목록을 `<ViewTransition key={period} enter="fade-swap" exit="fade-swap" default="none">`로 감싸 홈의 `?period=` 이동 때 목록만 교차 전환한다. 카드 이름 쌍이 있으면 카드가 새 순서 자리로 이어지는데, 이는 의도한 동작이다.
- `AdminDashboard`: `changeTab`의 상태 변경을 `startTransition`으로 감싸고, 탭 내용 영역을 `<ViewTransition update="tab-swap" default="none">`로 감싼다. `replaceState`와 탭 밑줄은 그대로 둔다.
- `SiteHeader`: `style={{ viewTransitionName: 'site-header' }}`.
- `globals.css`(전환 클래스는 `::view-transition-old(.이름)`/`::view-transition-new(.이름)`로 지정):
  - `page-exit`(old): 150ms `opacity 1→0`. `page-enter`(new): 150ms 지연 뒤 250ms `opacity 0→1`과 `translateY(8px)→0`.
  - `morph` 그룹: 400ms.
  - `fade-swap`, `tab-swap`: old 150ms 사라짐, new 250ms 나타남(교차).
  - `site-header`: 그룹 `animation: none; z-index: 100`, old `display: none`, new `animation: none`.
  - `::view-transition { pointer-events: none; }`
  - `@media (prefers-reduced-motion: reduce)`: `::view-transition-old(*), ::view-transition-new(*), ::view-transition-group(*) { animation-duration: 0s !important; animation-delay: 0s !important; }`

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/components/transitions.test.ts`)

```ts
it('이어짐 이름은 슬러그로 만들고 CSS에 안전한 문자만 쓴다', () => {
  expect(projectIconTransitionName('token-stats')).toBe('project-icon-token-stats');
  expect(projectNameTransitionName('app')).toBe('project-name-app');
  expect(projectIconTransitionName('a.b c')).toBe('project-icon-a_b_c');
});
it('전환 CSS가 퇴장·등장·머리글 고정·클릭 통과·동작 줄이기 규칙을 갖는다', () => {
  const css = readFileSync('src/app/globals.css', 'utf8');
  for (const s of ['::view-transition-old(.page-exit)', '::view-transition-new(.page-enter)', '::view-transition-group(.morph)',
    '::view-transition-new(.tab-swap)', '::view-transition-group(site-header)', 'pointer-events: none']) expect(css).toContain(s);
  expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*::view-transition-group\(\*\)[\s\S]*animation-duration: 0s/);
});
it('페이지 전환 감싸기는 내용을 그대로 렌더링한다', () => {
  expect(renderToStaticMarkup(createElement(PageTransition, null, createElement('p', null, '내용')))).toContain('<p>내용</p>');
});
```

`ViewTransition`의 `name`은 서버 렌더 HTML에 남지 않으므로, 카드·머리말·관리자 표의 이름 적용(리뷰 집중 3)은 Task 4에서 브라우저로 확인한다(`document.getAnimations()`나 전환 중 `::view-transition-group(project-icon-…)` 존재 확인).

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/transitions.test.ts`, FAIL.
- [ ] **Step 3: 구현** — 위 인터페이스대로. `ViewTransition`은 `import { ViewTransition } from 'react'`.
- [ ] **Step 4: 통과 확인** — `npx vitest run && npm run lint && npm run build`
- [ ] **Step 5: 커밋** — `화면 개선: 페이지 전환, 카드에서 상세로 이어지는 연출, 관리자 탭 교차 전환 추가`

---

### Task 3: 진입 연출을 GPU 가림막 방식으로 바꾸기

**Files:**
- Create: `src/components/motion/RevealMask.tsx`
- Modify: `src/components/charts/ContributionGraph.tsx`(2D, 3D), `src/components/charts/MiniHeatmap.tsx`, `src/components/charts/ModelStackChart.tsx`, `src/app/globals.css`
- Test: `tests/components/charts.test.ts`(기존 진입 연출 테스트 수정), `tests/components/home.test.ts`(필요하면 수정), `tests/components/transitions.test.ts`(CSS 단언 추가)

**Interfaces:**
- Produces: `RevealMask({ durationMs: number; delayMs?: number; className?: string })` — 부모(반드시 `relative`) 위를 덮는 `aria-hidden` HTML `div`(`data-slot="reveal-mask"`, `pointer-events-none`, `absolute inset-0`). 배경은 패널색(`bg-panel`)이고 왼쪽 가장자리에 패널색→투명 그라데이션(약 48px)이 붙어 있다. 애니메이션 `animate-reveal-mask`: `transform: translateX(0)` → `translateX(calc(100% + 48px))`, 곡선은 전체 제약의 곡선, `animation-fill-mode: both`. 시간과 지연은 props로 `style`에 넣는다.
- `globals.css`:
  - `--animate-reveal-mask`와 `@keyframes reveal-mask` 추가.
  - `@media (prefers-reduced-motion: reduce) { [data-slot='reveal-mask'] { display: none; } }`(리뷰 집중 1).
  - 더 이상 쓰지 않는 `cell-in`, `reveal-x` 키프레임과 `--animate-*` 토큰, 관련 `@utility`를 지운다(`grep -rn "cell-in\|reveal-x" src tests`로 남은 사용처가 없는지 확인).
- `ContributionGraph`(2D와 3D): 칸별 `animate-cell-in`과 지연을 없애고, `intro`일 때 그래프 SVG를 감싼 요소(가로 스크롤 안쪽, `relative`) 위에 `RevealMask durationMs={900}`을 둔다. 3D 선택 테두리의 `animate-fade-in`도 지운다.
- `MiniHeatmap`: 칸별 애니메이션을 없애고 `intro`일 때 `RevealMask durationMs={520}`(카드 지연과 합쳐 약 0.7초)을 둔다. 서버 렌더가 가능해야 하므로 `RevealMask`는 훅을 쓰지 않는다.
- `ModelStackChart`: `animate-reveal-x`를 없애고 `intro`일 때 그래프 영역 위에 `RevealMask durationMs={1100}`을 둔다.
- `intro` 값과 그 조건은 호출하는 쪽(`ProjectDetailView`, `ProjectGrid`)에서 바꾸지 않는다.

- [ ] **Step 1: 테스트 수정과 추가**

```ts
it('진입 연출 중에만 잔디 위에 가림막을 하나 둔다', () => {
  for (const mode of ['2d', '3d'] as const) {
    const on = render(ContributionGraph, { daily, todayKey: TODAY, mode, selectedDate: null, intro: true });
    expect(on.match(/data-slot="reveal-mask"/g)).toHaveLength(1);
    expect(on).not.toContain('animate-cell-in');
    expect(render(ContributionGraph, { daily, todayKey: TODAY, mode, selectedDate: null, intro: false })).not.toContain('reveal-mask');
  }
});
it('누적 차트와 홈 작은 잔디도 진입 연출 중에만 가림막을 둔다', ...); // ModelStackChart intro true/false, MiniHeatmap intro true/false
it('가림막은 동작 줄이기에서 숨는다', () => {
  const css = readFileSync('src/app/globals.css', 'utf8');
  expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\[data-slot='reveal-mask'\][\s\S]*display: none/);
  expect(css).not.toMatch(/@keyframes (cell-in|reveal-x)/);
});
```

기존 `'진입 연출 중에만 칸 애니메이션 클래스를 붙인다'`류 테스트(`animate-cell-in`, `animate-reveal-x`, 칸 지연 값 단언)는 위 단언으로 바꾼다.

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components`, 새 단언이 FAIL.
- [ ] **Step 3: 구현** — 위 인터페이스대로.
- [ ] **Step 4: 통과 확인** — `npx vitest run && npm run lint && npm run build`
- [ ] **Step 5: 커밋** — `화면 개선: 잔디와 차트 진입 연출을 GPU로 움직이는 가림막 방식으로 변경`

---

### Task 4: 브라우저 확인

**Files:**
- Modify: 확인 중 발견한 문제의 수정만

- [ ] **Step 1: 운영 빌드로 서버 실행** — `npm run build` 뒤 가짜 데이터 DB로 `next start -H 0.0.0.0 -p 3000`. 브라우저는 `http://192.168.0.8:3000`.
- [ ] **Step 2: 확인** (1440px, 390px)
  - 홈 → 상세 카드 클릭: 진행 막대가 보이고(대기 120ms 초과 시), 대표 이미지와 이름이 머리말로 이어지고, 나머지는 퇴장 후 등장한다. 머리글은 움직이지 않는다.
  - 머리글 "프로젝트"로 홈 복귀: 반대로 이어진다.
  - 홈 ↔ 관리자 머리글 이동: 페이드 전환.
  - 홈 기간 전환: 목록만 교차 전환.
  - 관리자 탭: 내용 교차 전환, 밑줄 이동, `?tab=` 유지.
  - 상세 진입: 가림막이 왼쪽에서 걷히고 한 번만 재생. 기간·2D/3D 변경 시 다시 나오지 않음(리뷰 집중 5).
  - 페이지 전체가 같이 깜빡이는 기본 루트 교차 전환이 거슬리면 `::view-transition-old(root), ::view-transition-new(root)` 애니메이션을 끄는지 검토한다.
  - 동작 줄이기(`emulate reducedMotion: 'reduce'`): 전환 즉시, 가림막 없음, 내용 가려지지 않음(리뷰 집중 1).
  - 진입 연출 중 프레임 간격을 `requestAnimationFrame`으로 잰다. 탭이 백그라운드라 1초 간격으로 묶이면 측정값을 쓰지 않고 그렇게 기록한다.
- [ ] **Step 3: 문제 수정 후 `npm test && npm run lint && npm run build` 재실행, 커밋** — `수정: …`

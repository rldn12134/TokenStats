# 다크 / 라이트 테마 전환 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 사이트 전체에 시스템 · 라이트 · 다크 테마 전환을 넣는다. 처음엔 OS 설정을 따르고, 고른 값은 localStorage에 기억하며, 새로 고침 때 깜빡이지 않는다.

**Architecture:** `@theme`의 다크 색 토큰은 그대로 두고 `html[data-theme='light']`(그리고 스크립트가 없을 때의 `prefers-color-scheme: light`)에서 같은 CSS 변수를 라이트 값으로 덮어쓴다. `<head>` 인라인 스크립트가 첫 그림 전에 `data-theme`을 정하고, 머리글의 테마 버튼(기존 Radix Select 재사용)이 값을 바꾼다. 컴포넌트에 직접 적힌 다크 색은 토큰·CSS 변수로 옮긴다.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS v4(`@theme`), Radix Select, lucide-react, Vitest(`renderToStaticMarkup`, node 환경).

**Spec:** `docs/superpowers/specs/2026-12-07-light-theme-design.md`

## Global Constraints

- 저장 값 `'system' | 'light' | 'dark'`, localStorage 키 `tokenstats:theme`. 없거나 모르는 값 → `system`.
- 적용 표시는 `html`의 `data-theme="light" | "dark"`와 `style.colorScheme`. `system`은 `matchMedia('(prefers-color-scheme: light)')`로 정한다.
- 새 의존성 추가 금지(`next-themes`, Radix dropdown 등). 메뉴는 이미 있는 `@radix-ui/react-select`를 쓴다.
- 라이트 팔레트는 스펙 표의 값을 그대로 쓴다. `primary`/`brand`/`ring`(`#2f7bff`), 모델 색(`MODEL_PALETTE`), 토큰 종류 색, 배너 SVG(`src/shared/banner/**`, `bannerAccents.ts`)는 바꾸지 않는다.
- 전환 페이드는 색 속성에만 200ms, `prefers-reduced-motion: reduce`이면 즉시.
- 화면 문구·주석은 한국어, 새 컴포넌트는 `data-slot`을 단다.
- SVG에서 CSS 변수 색은 프레젠테이션 속성(`fill="var(..)"`)이 아니라 `style` 또는 클래스로 준다.

## Review Focus

- localStorage 접근이 예외를 던지는 브라우저(사생활 보호 모드 등) → 시작 스크립트와 버튼이 죽지 않고 `system`으로 동작해야 한다. (Task 1, Task 4 테스트)
- 사용자가 다크를 골랐는데 OS는 라이트 → `@media (prefers-color-scheme: light)` 대체 규칙이 `data-theme`이 있을 때 끼어들면 안 된다. (Task 2 테스트: `html:not([data-theme])`)
- 동작 줄이기 설정 → 테마 전환 페이드 규칙이 전역 `transition: none !important`보다 구체적이라 이겨 버리면 안 된다. (Task 2 테스트: `no-preference` 미디어 안)
- 서버 렌더와 첫 클라이언트 렌더의 버튼 아이콘이 같아야 한다(하이드레이션 불일치 없음). (Task 4 테스트: 마운트 전 시스템 아이콘)
- SVG 잔디·모델 마크가 CSS 변수 색을 프레젠테이션 속성으로 받아 검게 그려지는 경우. (Task 3 테스트: `style="fill:var(--contrib-…)"`)

---

### Task 1: 테마 값 로직과 시작 스크립트

**Files:**
- Create: `src/shared/theme.ts`
- Test: `tests/shared/theme.test.ts`

**Interfaces:**
- Produces:
  - `type ThemePreference = 'system' | 'light' | 'dark'`
  - `type ResolvedTheme = 'light' | 'dark'`
  - `const THEME_STORAGE_KEY = 'tokenstats:theme'`
  - `const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark']`
  - `parseThemePreference(value: unknown): ThemePreference`. `'light'`/`'dark'`/`'system'`만 인정하고 나머지는 `'system'`.
  - `resolveTheme(preference: ThemePreference, prefersLight: boolean): ResolvedTheme`
  - `const THEME_INIT_SCRIPT: string`: 즉시 실행 함수. `localStorage.getItem(THEME_STORAGE_KEY)`를 읽고(try/catch, 실패 시 system), `document.documentElement.dataset.theme`과 `style.colorScheme`을 정한다. 위 상수 값은 템플릿 문자열로 끼워 넣어 한 곳에서만 정의한다.

- [ ] **Step 1: Write the failing test** (`tests/shared/theme.test.ts`)

```ts
describe('테마 값', () => {
  it('모르는 값은 system으로 읽는다', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
    for (const v of [null, undefined, '', 'Light', 'blue', 1]) expect(parseThemePreference(v)).toBe('system');
  });

  it('system은 OS 설정으로, 나머지는 고른 값으로 정한다', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
  });
});

describe('시작 스크립트', () => {
  // 스크립트를 가짜 window/document로 실행해 html에 붙는 값을 본다.
  function run(stored: string | null | Error, prefersLight: boolean) {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
    const localStorage = {
      getItem: (key: string) => {
        if (stored instanceof Error) throw stored;
        return key === 'tokenstats:theme' ? stored : null;
      }
    };
    const matchMedia = (q: string) => ({ matches: q === '(prefers-color-scheme: light)' && prefersLight });
    new Function('document', 'localStorage', 'matchMedia', 'window', THEME_INIT_SCRIPT)(
      { documentElement: root }, localStorage, matchMedia, { localStorage, matchMedia }
    );
    return root;
  }

  it('저장 값을 따르고 없으면 OS를 따른다', () => {
    expect(run('dark', true).dataset.theme).toBe('dark');
    expect(run('light', false).style.colorScheme).toBe('light');
    expect(run(null, true).dataset.theme).toBe('light');
    expect(run('weird', false).dataset.theme).toBe('dark');
  });

  it('localStorage가 예외를 던지면 OS를 따른다', () => {
    expect(run(new Error('denied'), true).dataset.theme).toBe('light');
  });

  it('키 이름을 한 곳에서 끼워 넣는다', () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain('data');
  });
});
```

스크립트는 `localStorage`, `matchMedia`, `document`를 전역 이름으로 참조해야 한다(위 테스트가 그 이름들을 인자로 넘긴다). `window.` 접두사는 쓰지 않는다.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/shared/theme.test.ts`
Expected: FAIL (`@/shared/theme` 모듈 없음)

- [ ] **Step 3: Implement `src/shared/theme.ts`** with the interfaces above.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/shared/theme.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/shared/theme.ts tests/shared/theme.test.ts
git commit -m "feat(theme): 테마 저장 값 해석과 시작 스크립트"
```

---

### Task 2: 라이트 팔레트 CSS와 시작 스크립트 적용

**Files:**
- Modify: `src/app/globals.css` (`@theme` L3-36, `html` L163-171, `body` L242-248, 끝의 reduced-motion 블록 L538)
- Modify: `src/app/layout.tsx:28-36`
- Test: `tests/components/theme.test.ts` (Create)

**Interfaces:**
- Consumes: `THEME_INIT_SCRIPT` (Task 1)
- Produces (CSS 변수/유틸리티, Task 3·4가 쓴다):
  - 새 `@theme` 토큰(다크 값): `--color-raised: #1a1d24`(세그먼트 선택 배경), `--color-overlay: rgb(0 0 0 / 0.7)`(대화상자 뒤 막), `--color-success: #35d0a0`, `--color-header: rgb(0 0 0 / 0.55)`(머리글 반투명 배경). → `bg-raised`, `bg-overlay`, `text-success`/`bg-success`/`border-success`, `bg-header`.
  - 일반 변수(`:root`/`html`에 둠, 유틸리티 아님): `--icon-tile-from: #1a1d24`, `--icon-tile-to: #0e1014`, `--contrib-0`~`--contrib-5`(다크: `#12151b #0c2650 #11408f #1a62d4 #3b8bff #9cc8ff`), `--glow: rgba(47, 123, 255, 0.16)`, 기존 `--scrollbar-thumb`/`--scrollbar-thumb-hover`.
  - 테마 전환 중 표시 클래스: `html.theme-switching` (Task 4가 붙였다 뗀다).

- [ ] **Step 1: Write the failing test** (`tests/components/theme.test.ts`)

```ts
const css = readFileSync('src/app/globals.css', 'utf8');
const block = (selector: string) => {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
};

describe('라이트 팔레트 CSS', () => {
  const LIGHT = {
    '--color-background': '#f5f6f8', '--color-panel': '#ffffff', '--color-panel-2': '#f0f2f5',
    '--color-border': '#e2e5ea', '--color-line-strong': '#d2d7de', '--color-foreground': '#111418',
    '--color-dim': '#5a616d', '--color-faint': '#8a909b', '--color-primary-bright': '#1d5fd6',
    '--color-destructive': '#e11d48', '--contrib-0': '#ebedf0', '--contrib-5': '#1550c0'
  };

  it("html[data-theme='light']가 주요 토큰과 잔디 색을 덮어쓴다", () => {
    const light = block("html[data-theme='light']");
    for (const [name, value] of Object.entries(LIGHT)) expect(light).toContain(`${name}: ${value}`);
    expect(light).toContain('color-scheme: light');
  });

  it('스크립트가 없을 때만 OS 라이트 설정을 따른다', () => {
    expect(css).toMatch(/@media \(prefers-color-scheme: light\) \{\s*html:not\(\[data-theme\]\) \{/);
    const fallback = block('html:not([data-theme])');
    for (const [name, value] of Object.entries(LIGHT)) expect(fallback).toContain(`${name}: ${value}`);
  });

  it('테마 전환 페이드는 동작 줄이기가 아닐 때만 색 속성에 건다', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*html\.theme-switching/);
    const fade = block('html.theme-switching');
    expect(fade).toMatch(/transition-property:[^;]*background-color/);
    expect(fade).not.toMatch(/transition-property:[^;]*(transform|translate|opacity)/);
    expect(fade).toContain('200ms');
  });
});

describe('시작 스크립트 적용', () => {
  it('layout이 head에 시작 스크립트를 넣고 하이드레이션 경고를 끈다', () => {
    const layout = readFileSync('src/app/layout.tsx', 'utf8');
    expect(layout).toContain('THEME_INIT_SCRIPT');
    expect(layout).toContain('suppressHydrationWarning');
    expect(layout).toMatch(/<head>[\s\S]*<script[\s\S]*<\/head>/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/theme.test.ts`
Expected: FAIL (`html[data-theme='light']` 없음)

- [ ] **Step 3: Edit `src/app/globals.css`**

- `@theme`에 위 새 토큰 4개를 다크 값으로 추가.
- `html` 규칙에 `--icon-tile-*`, `--contrib-*`, `--glow` 다크 값을 추가(기존 `color-scheme: dark`, 스크롤바 변수 유지). `body` 배경의 `rgba(47, 123, 255, 0.16)`을 `var(--glow)`로.
- `html[data-theme='light'] { … }` 블록: 스펙 표의 모든 라이트 값(background/canvas, card/panel, popover/secondary/muted/panel-2, accent, border/edge, input/line-strong, foreground/ink/모든 `*-foreground`(단 `primary-foreground`는 `#ffffff`, `destructive-foreground`는 그대로), muted-foreground/dim, faint, primary-bright, primary-soft, destructive) + `--color-raised: #ffffff`, `--color-overlay: rgb(17 20 24 / 0.4)`, `--color-success: #0f9f74`, `--color-header: rgb(245 246 248 / 0.75)`, `--icon-tile-from: #eef1f5`, `--icon-tile-to: #e2e6ec`, `--contrib-0..5`(스펙 값), `--glow: rgba(47, 123, 255, 0.08)`, `--scrollbar-thumb: #cfd4db`, `--scrollbar-thumb-hover: #b7bec8`, `color-scheme: light`.
- 같은 선언을 `@media (prefers-color-scheme: light) { html:not([data-theme]) { … } }`에 한 번 더 둔다(테스트가 두 블록 모두 확인).
- 파일 끝 근처에 `@media (prefers-reduced-motion: no-preference) { html.theme-switching, html.theme-switching *, html.theme-switching *::before, html.theme-switching *::after { transition-property: color, background-color, border-color, fill, stroke, box-shadow, outline-color, text-decoration-color !important; transition-duration: 200ms !important; transition-timing-function: ease !important; } }`.

- [ ] **Step 4: Edit `src/app/layout.tsx`**

`<html … suppressHydrationWarning>` 그리고 `<body>` 앞에 `<head><script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /></head>`. 주석 한 줄: 첫 그림 전에 테마를 정해 깜빡임을 막는다.

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/components/theme.test.ts tests/components/transitions.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/app/globals.css src/app/layout.tsx tests/components/theme.test.ts
git commit -m "feat(theme): 라이트 팔레트와 첫 그림 전 테마 적용"
```

---

### Task 3: 컴포넌트에 직접 적힌 다크 색을 토큰으로

**Files:**
- Modify: `src/shared/contribution.ts:4-12`
- Modify: `src/components/charts/ContributionGraph.tsx` (L5, L31-36 `shade` 삭제, L107, L132-134, L177-199, L210)
- Modify: `src/components/charts/MiniHeatmap.tsx:2,36`
- Modify: `src/components/project/ActivityPanel.tsx:5,60-62`
- Modify: `src/components/charts/TokenMixBar.tsx:12`, `src/components/charts/RankingList.tsx:28,34,36`, `src/components/charts/ModelStackChart.tsx:97,123`
- Modify: `src/components/ProjectIcon.tsx:50`, `src/components/SiteHeader.tsx:12`, `src/components/ui/dialog.tsx:23`, `src/components/ui/segmented.tsx:5`, `src/components/admin/SyncStatusBar.tsx:72,101`
- Modify: `src/shared/modelColors.ts` (함수 추가), `src/components/ModelMark.tsx`, `src/shared/chartMath.ts:34`, `src/components/project/ProjectDetailView.tsx:254`, `src/components/project/DayBreakdownPanel.tsx:116`, `src/components/charts/ModelStackChart.tsx:141-146`
- Test: `tests/components/theme.test.ts` (추가), 기존 `tests/components/home.test.ts:80`, `tests/components/project-icon.test.ts:24` 수정

**Interfaces:**
- Consumes: Task 2의 `--contrib-N`, `--icon-tile-from/to`, `bg-raised`, `bg-overlay`, `bg-header`, `*-success`
- Produces:
  - `src/shared/contribution.ts`: `CONTRIBUTION_COLORS` 삭제 → `const CONTRIBUTION_LEVELS = [0, 1, 2, 3, 4, 5] as const`, `contributionColor(level: number): string` → `` `var(--contrib-${level})` ``, `contributionSideColor(level: number, percent: number): string` → `` `color-mix(in srgb, var(--contrib-${level}) ${percent}%, black)` ``.
  - `src/shared/modelColors.ts`: `modelCssColor(name: string): string`. 제공사 색이 테마별로 다르면 `` `light-dark(${dark}, ${light})` ``(OpenAI), 아니면 `modelColor(name)`. 웹 화면(ModelMark, chartMath, ProjectDetailView, DayBreakdownPanel)은 이것을 쓰고, 배너(`banner/parts.ts`)는 기존 `modelColor`를 그대로 쓴다.

- [ ] **Step 1: Write the failing tests** (`tests/components/theme.test.ts`에 추가)

```ts
describe('직접 적힌 다크 색 정리', () => {
  it('컴포넌트에 다크 전용 색이 남아 있지 않다', () => {
    const files = globSync('src/components/**/*.tsx'); // node:fs globSync
    const banned = ['#5f6570', '#14171c', '#1a1d24', '#272b33', '#1b1e24', 'bg-black/55', 'bg-black/70', "'#fff'", '"#fff"', '#35d0a0'];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      for (const color of banned) expect(source, `${file}: ${color}`).not.toContain(color);
    }
  });

  it('잔디 칸은 CSS 변수 색을 style로 받는다', () => {
    const daily = [{ date: '2026-12-01', tokens: 10 }, { date: '2026-12-02', tokens: 100 }];
    const flat = renderToStaticMarkup(createElement(ContributionGraph, { daily, todayKey: '2026-12-02', mode: '2d', selectedDate: null, weeks: 2 }));
    expect(flat).toContain('fill:var(--contrib-5)');
    expect(flat).not.toMatch(/fill="var\(/);
    const sky = renderToStaticMarkup(createElement(ContributionGraph, { daily, todayKey: '2026-12-02', mode: '3d', selectedDate: '2026-12-02', weeks: 2 }));
    expect(sky).toContain('color-mix(in srgb, var(--contrib-5) 55%, black)');
    expect(sky).toContain('stroke-foreground');
    const mini = renderToStaticMarkup(createElement(MiniHeatmap, { daily, todayKey: '2026-12-02', weeks: 2 }));
    expect(mini).toContain('background:var(--contrib-5)');
  });

  it('OpenAI 마크는 테마에 따라 색이 바뀐다', () => {
    expect(modelCssColor('gpt-5')).toBe('light-dark(#d4d8de, #3b4049)');
    expect(modelCssColor('claude-opus-4')).toBe('#d97757');
    const mark = renderToStaticMarkup(createElement(ModelMark, { name: 'gpt-5' }));
    expect(mark).toContain('fill:light-dark(#d4d8de, #3b4049)');
  });
});
```

기존 테스트 수정: `home.test.ts:80`, `project-icon.test.ts:24`의 기대값을 `'linear-gradient(135deg,var(--icon-tile-from),var(--icon-tile-to))'`로.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/components/theme.test.ts`
Expected: FAIL (금지 색 발견, `contributionColor`/`modelCssColor` 없음)

- [ ] **Step 3: Implement**

- 잔디: Produces의 함수로 바꾸고, `ContributionGraph`의 `<rect>`/`<polygon>`은 `style={{ fill: … }}`. 2D 라벨 `fill-[#5f6570]` → `fill-faint`. 선택 테두리 `stroke="#fff"` 3곳 → `className="stroke-foreground"`(굵기 속성은 유지). `MiniHeatmap`·`ActivityPanel` 범례는 `CONTRIBUTION_LEVELS.map(contributionColor)`.
- 차트 글자 `text-[#5f6570]` → `text-faint`, `bg-[#14171c]` → `bg-panel-2`, `ModelStackChart` 격자선 `stroke` → `style={{ stroke: i === 0 ? 'var(--color-line-strong)' : 'var(--color-border)' }}`.
- `ModelStackChart`의 영역·선 색(`layer.color`)과 `ModelMark`의 `fill={color}`은 `style={{ fill }}`/`style={{ stroke }}`로 옮기고, `chartMath`·`ProjectDetailView`·`DayBreakdownPanel`·`ModelMark`은 `modelCssColor`를 쓴다.
- `ProjectIcon`: `linear-gradient(135deg,var(--icon-tile-from),var(--icon-tile-to))`.
- `SiteHeader`: `bg-black/55` → `bg-header`. `dialog.tsx`: `bg-black/70` → `bg-overlay`. `segmented.tsx`: `data-[state=on]:bg-[#1a1d24]` → `data-[state=on]:bg-raised`. `SyncStatusBar`: `#35d0a0` → `success` 토큰(`bg-success`, `border-success/30 bg-success/10 text-success`; 점의 바깥 그림자는 `shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-success)_15%,transparent)]`). 노랑(`#f2b23e`)과 로고 그림자는 그대로.

- [ ] **Step 4: Run all tests and type check**

Run: `npm test && npm run lint`
Expected: 모두 PASS, `tsc` 오류 없음

- [ ] **Step 5: Commit**

```bash
git add -A src tests
git commit -m "refactor(theme): 직접 적힌 다크 색을 테마 토큰으로"
```

---

### Task 4: 테마 상태와 머리글 버튼

**Files:**
- Create: `src/components/theme/themeStore.ts`
- Create: `src/components/theme/ThemeToggle.tsx`
- Modify: `src/components/SiteHeader.tsx:30-32`
- Test: `tests/components/theme.test.ts` (추가)

**Interfaces:**
- Consumes: `ThemePreference`, `THEME_STORAGE_KEY`, `THEME_PREFERENCES`, `parseThemePreference`, `resolveTheme` (Task 1); CSS 클래스 `html.theme-switching` (Task 2)
- Produces:
  - `themeStore.ts`(`'use client'` 아님, 순수 브라우저 모듈):
    - `readThemePreference(): ThemePreference`: localStorage 예외 → `'system'`.
    - `applyTheme(preference: ThemePreference, options?: { animate?: boolean }): void`: `data-theme`/`colorScheme`을 정한다. `animate`이면 `theme-switching`을 붙이고 250ms 뒤 뗀다.
    - `setThemePreference(preference: ThemePreference): void`: 저장(예외 무시) → `applyTheme(preference, { animate: true })` → 구독자 알림.
    - `subscribeTheme(listener: () => void): () => void`: 구독자 목록, `storage` 이벤트(다른 탭), `matchMedia('(prefers-color-scheme: light)')` 변화를 듣는다. OS가 바뀌면 현재 값이 `system`일 때만 `applyTheme('system', { animate: true })`.
  - `ThemeToggle.tsx`(`'use client'`): `export const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; Icon: LucideIcon }>` = 시스템(`MonitorIcon`), 라이트(`SunIcon`), 다크(`MoonIcon`) 순서. `export function ThemeToggle()`: `useSyncExternalStore(subscribeTheme, readThemePreference, () => 'system')`로 값을 읽어 하이드레이션 전에는 시스템 아이콘을 그린다.

- [ ] **Step 1: Write the failing tests** (`tests/components/theme.test.ts`에 추가)

```ts
describe('테마 버튼', () => {
  it('세 항목을 시스템·라이트·다크 순서로 준다', () => {
    expect(THEME_OPTIONS.map((o) => [o.value, o.label])).toEqual([
      ['system', '시스템'], ['light', '라이트'], ['dark', '다크']
    ]);
  });

  it('서버 렌더에서는 이름표와 시스템 아이콘을 그린다', () => {
    const html = renderToStaticMarkup(createElement(ThemeToggle));
    expect(html).toContain('aria-label="테마 선택"');
    expect(html).toContain('data-slot="theme-toggle"');
    expect(html).toContain('lucide-monitor');
  });

  it('머리글 관리자 링크 옆에 버튼이 있다', () => {
    const html = renderToStaticMarkup(createElement(SiteHeader));
    expect(html.indexOf('관리자')).toBeLessThan(html.indexOf('data-slot="theme-toggle"'));
  });
});

describe('테마 상태', () => {
  // vitest node 환경: globalThis에 가짜 localStorage/document/matchMedia를 심고 끝나면 지운다.
  it('저장 값을 읽고 localStorage가 막혀 있으면 system', () => { … readThemePreference() … });
  it('고르면 저장하고 html에 바로 적용한다', () => { setThemePreference('light') → localStorage 'tokenstats:theme' === 'light', dataset.theme === 'light', colorScheme === 'light' });
  it('system일 때만 OS 변화를 따른다', () => { matchMedia change 리스너 호출 → system이면 dataset.theme 바뀜, dark를 고른 뒤엔 그대로 });
});
```

`테마 상태` 세 테스트는 위 설명대로 가짜 전역(`dataset`, `style`, `classList.add/remove`, `addEventListener`가 있는 `matchMedia` 반환 객체)을 만들어 실제로 검증한다. `vi.useFakeTimers()`로 250ms 뒤 `theme-switching` 제거도 확인한다.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/components/theme.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: Implement `themeStore.ts` and `ThemeToggle.tsx`**

`ThemeToggle`은 `Select`/`SelectContent`/`SelectItem`(`src/components/ui/select.tsx`)을 재사용한다. 트리거는 `SelectPrimitive.Trigger`를 직접 써서 아래 화살표 없이 아이콘만 있는 `size-8` 정사각 버튼(`rounded-md text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50`), `aria-label="테마 선택"`, `data-slot="theme-toggle"`. 항목은 아이콘 + 이름, 현재 값에 기존 체크 표시. `SelectContent`는 `align="end"`. `onValueChange` → `setThemePreference(parseThemePreference(v))`.

- [ ] **Step 4: Add to `SiteHeader`**

`관리자` 링크 뒤에 `<ThemeToggle />`. `ml-auto`는 관리자 링크에 그대로 두고, 버튼과의 간격은 nav의 `gap-7`이 너무 넓으면 두 요소를 `ml-auto flex items-center gap-3` 묶음으로 옮긴다.

- [ ] **Step 5: Run all tests and type check**

Run: `npm test && npm run lint`
Expected: 모두 PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/theme src/components/SiteHeader.tsx tests/components/theme.test.ts
git commit -m "feat(theme): 머리글 테마 선택 버튼"
```

---

### Task 5: 브라우저 확인과 라이트 화면 다듬기

**Files:**
- Modify (필요할 때만): `src/app/globals.css`의 라이트 블록 두 곳, 대비가 약한 컴포넌트 클래스
- Modify: `README.md`(기능 목록에 테마 전환 한 줄)

- [ ] **Step 1: QA 서버 띄우기**

`npm run build` 후 `DATABASE_PATH=<QA DB 복사본> HUB_URL= ADMIN_PASSWORD=qa-verify-123 npx next start -p 3100 -H 0.0.0.0` (사용자의 3000 포트 dev 서버는 건드리지 않는다).

- [ ] **Step 2: 두 테마로 화면 확인 (browse)**

라이트·다크 각각: 홈(카드·미니 잔디), 세부(잔디 2D/3D·선택 칸 테두리, 모델 추이·순위, 하루 상세), 관리자 목록·동기화 줄·새 프로젝트 대화상자·폴더 선택·수정 화면(일반/공개 설정 빗금/배너). 확인 기준: 글자가 배경과 충분히 구분되고, 테두리·패널 경계가 보이며, OpenAI 마크와 동기화 '성공' 배지가 라이트에서 읽힌다. 고칠 곳은 라이트 블록 두 곳에 같이 반영한다.

- [ ] **Step 3: 깜빡임·기억·추종 확인**

라이트 고른 뒤 새로 고침 → 첫 화면부터 라이트(`document.documentElement.dataset.theme`이 하이드레이션 전에 이미 `light`). 버튼 메뉴를 키보드(Enter, 화살표, Esc)로 조작. 시스템 선택 상태에서 OS 설정 변화는 브라우저에서 `prefers-color-scheme` 에뮬레이션이 가능하면 확인하고, 안 되면 Task 4 테스트로 갈음했다고 기록한다. 전환 때 색만 페이드되고 카드가 움직이지 않는지 본다.

- [ ] **Step 4: README 한 줄 추가, 전체 테스트**

Run: `npm test && npm run lint`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A src README.md
git commit -m "style(theme): 라이트 화면 대비 다듬기"
```

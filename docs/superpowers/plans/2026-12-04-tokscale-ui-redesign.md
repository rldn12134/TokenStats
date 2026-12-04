# Tokscale 스타일 UI 전면 개편 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**목표:** 홈, 프로젝트 상세, 관리자 화면을 Tokscale 분위기의 새 레이아웃과 시각화, 애니메이션으로 바꾼다. 프로젝트 대표 이미지 업로드도 추가한다.

**구조:**
- 서버: 모델별 일별 추이(`modelTrend`), 하루 상세 API, 대표 이미지 저장/조회 API를 추가한다. 기존 테이블은 건드리지 않고 새 테이블 하나만 추가한다.
- 화면: 순수 계산 함수(`src/shared`, `src/lib`)와 SVG 차트 컴포넌트(`src/components/charts`)를 먼저 만든다. 그다음 화면별 폴더(`src/components/project`, `src/components/home`, `src/components/admin`)에서 조립한다.
- 애니메이션: Tailwind `@theme`의 `--animate-*` 키프레임과 requestAnimationFrame 카운트업 훅으로 만든다.

**기술 스택:** Next.js 16.5(App Router), React 19, Tailwind CSS 4, TypeScript strict, better-sqlite3, vitest(node 환경, `tests/**/*.test.ts`), Radix(Select 기존 + Tabs, Switch, Dialog 추가), `@fontsource-variable/figtree`, `pretendard`.

**설계 문서:** `docs/superpowers/specs/2026-12-04-tokscale-ui-redesign-design.md`. 실행자는 이 계획과 설계 문서를 둘 다 읽는다. 목업은 `/tmp/opencode/tokenstats-mockups/`에 있다. 스타일은 `base.css`, 그리기 방식은 `data.js`의 `heatmap`, `heatmap3d`, `area`, `mix`, `ranking`, `day`, 홈 카드는 `home.js`의 `mini`, 관리자는 `admin.html`을 참고한다.

**작업 위치:** worktree `/home/ubuntu/.local/share/opencode/worktree/0a9e6f/shadcn-ui-refresh`(detached HEAD, `f4c37dd` 위). 원격 브랜치는 `shadcn-ui-refresh`(PR #1)다.

## 전체 제약

- 사람이 읽는 문구(UI 문구, 주석, 테스트 설명 `describe`/`it`, 문서, 커밋 메시지, PR 본문)는 모두 한국어로 쓴다. 식별자, 패키지명, 환경 변수명은 영어 그대로 둔다.
- 커밋 메시지는 기존 형식을 따른다. 예: `기능: …`, `화면 개선: …`, `문서: …`, `테스트: …`.
- `next.config.ts`의 `agentRules: false`, `experimental.agentUpgrade: false`는 유지한다. 루트에 `AGENTS.md`가 생기면 안 된다.
- Next.js 16.5 API는 학습 데이터와 다를 수 있다. 라우트 핸들러, `next/font/local`, 설정을 쓰기 전에 `node_modules/next/dist/docs/app/`에서 해당 문서를 확인한다. 글꼴 문서는 `getting-started/fonts.md`, `api-reference/components/font.md`다.
- 기존 DB 테이블의 열은 바꾸지 않는다. 새 테이블 `project_group_icons`만 추가한다.
- 임베드 배너(`src/shared/bannerSvg.ts`, `src/shared/heatmap.ts`의 `levelFor`, `buildHeatmapGrid` 결과)는 바꾸지 않는다.
- 차트 라이브러리와 애니메이션 라이브러리는 쓰지 않는다. SVG와 CSS로 직접 만든다.
- 글꼴은 빌드 중에 네트워크에서 내려받지 않는다. npm 패키지 파일을 `next/font/local`로 불러온다.
- 지켜야 할 기존 동작:
  - 기간 선택, 화폐 선택(`localStorage` 키 `tokenstats:currency`)
  - 비공개 프로젝트 접근 제한(관리자가 아니면 `PrivateProjectGate`)
  - 관리자가 아니면 세션의 `folderLabel`과 `deviceId`를 지움
- 진입 연출은 페이지 첫 렌더에서 한 번만, 약 1.2초 안에 재생한다. `prefers-reduced-motion: reduce`이면 애니메이션과 전환을 모두 끈다.
- 색 값:
  - 배경 `#000000`, 패널 `#08090b`, 보조 패널 `#0e1014`, 선 `#1b1e24`, 강한 선 `#272b33`
  - 글자 `#f4f6f9`, 보조 `#8d939e`, 흐림 `#5f6570`
  - 강조 `#2f7bff`, 밝은 강조 `#6aa6ff`, 강조 배경 `rgba(47,123,255,.14)`
  - 잔디 `#12151b`, `#0c2650`, `#11408f`, `#1a62d4`, `#3b8bff`, `#9cc8ff`
  - 토큰 종류: 입력 `#3b8bff`, 출력 `#35d0a0`, 캐시 읽기 `#e86fa0`, 캐시 쓰기 `#f2b23e`, 추론 `#b9bec8`
  - 모델 팔레트: `#ff7a45`, `#ffb35c`, `#35d0a0`, `#f4d35e`, `#5ab8ff`, `#f472b6`, `#a3e635`, `#22d3ee`, `#fb923c`, `#c084fc`. '기타'는 `#8a7dff`.
- 토큰 구성 규칙: 막대와 비율은 입력, 출력, 캐시 읽기, 캐시 쓰기 4가지 합을 분모로 쓴다. 추론은 비율 없이 값만 보여준다.
- 검증 명령 세 가지가 모두 통과해야 한다: `npm test`, `npm run lint`, `npm run build`.

## 리뷰 집중 항목

1. **슬러그를 바꾼 프로젝트의 대표 이미지:** 이미지가 그대로 남고 새 슬러그 주소로 보여야 한다. Task 3에 테스트가 있다.
2. **하루 상세 날짜 경계:** 오늘(STATS_TIMEZONE 기준)과 370일 전은 200, 371일 전과 내일, `2026-02-30`은 400이어야 한다. Task 5에 테스트가 있다.
3. **모델이 정확히 5개인 프로젝트:** 누적 차트에 빈 '기타' 층이 생기면 안 된다. 별칭으로 합쳐진 모델은 하나로 세야 한다. Task 4에 테스트가 있다.
4. **사용량이 0인 프로젝트나 기간:** 잔디, 누적 차트, 토큰 구성, 하루 상세에 `NaN`이 나오거나 SVG 경로가 깨지면 안 되고, 빈 상태 문구가 보여야 한다. Task 1, 8, 9에 테스트가 있다.
5. **날짜나 기간을 빠르게 연달아 누를 때:** 늦게 도착한 이전 응답이 최신 선택을 덮으면 안 된다. Task 9에서 `AbortController`로 이전 요청을 취소하고, Task 12에서 브라우저로 확인한다.

---

### Task 1: 공용 계산 함수 (색, 잔디 단계, 차트, 모션, 날짜 제목)

**Files:**
- Create: `src/shared/modelColors.ts`, `src/shared/contribution.ts`, `src/shared/chartMath.ts`, `src/lib/motion.ts`
- Modify: `src/shared/types.ts`(타입 추가), `src/shared/formatters.ts`(`formatDayTitle` 추가)
- Create: `docs/superpowers/plans/2026-12-04-tokscale-ui-redesign.md`(이 계획 파일을 복사)
- Test: `tests/shared/visuals.test.ts`

**Interfaces:**
- Produces (`src/shared/types.ts`):
  ```ts
  export const OTHER_MODEL_LABEL = '기타';
  export interface ModelTrend { models: string[]; points: { date: string; values: number[] }[] }
  export interface DayDetail {
    date: string; tokens: number; costUsd: number; unpricedTokens: number; messageCount: number;
    tokenComponents: TokenComponents; models: ModelUsage[]; clients: ClientUsage[]; sessions: SessionSummary[];
  }
  ```
  `ProjectSummary`, `ProjectDetail`, `ProjectGroupInfo` 필드는 Task 3과 Task 4에서 추가한다.
- Produces (`src/shared/modelColors.ts`): `MODEL_PALETTE: readonly string[]`(10색), `OTHER_MODEL_COLOR = '#8a7dff'`, `modelColor(name: string): string`, `TOKEN_KIND_COLORS: { input; output; cacheRead; cacheWrite; reasoning }`(위 색 값).
- Produces (`src/shared/contribution.ts`): `CONTRIBUTION_COLORS: readonly string[]`(6단계), `contributionLevel(tokens: number, max: number): 0|1|2|3|4|5`, `activeDayCount(daily: DailyPoint[], todayKey: string): number`, `latestActiveDate(daily: DailyPoint[]): string | null`.
- Produces (`src/shared/chartMath.ts`): `SMOOTH_THRESHOLD_DAYS = 60`, `smoothSeries(values: number[], window: number): number[]`, `interface StackLayer { model: string; color: string; points: { date: string; y0: number; y1: number }[] }`, `buildStackLayers(trend: ModelTrend): StackLayer[]`, `stackMax(layers: StackLayer[]): number`.
- Produces (`src/lib/motion.ts`): `INTRO_MS = 1200`, `COUNT_UP_MS = 900`, `VALUE_CHANGE_MS = 500`, `easeOutCubic(t: number): number`, `tweenValue(from: number, to: number, elapsedMs: number, durationMs: number): number`.
- Produces (`src/shared/formatters.ts`): `formatDayTitle(date: string): string`. 예: `'2026-12-01'`은 `'12월 1일 화요일'`. UTC 기준으로 해석한다.

- [ ] **Step 1: 이 계획 파일을 저장소에 복사**

`cp /home/ubuntu/.opencode/plan/2026-12-04-tokscale-ui-redesign.md docs/superpowers/plans/`

- [ ] **Step 2: 실패하는 테스트 작성** (`tests/shared/visuals.test.ts`)

```ts
describe('모델 색', () => {
  it('같은 이름은 항상 같은 색이고 팔레트 안의 색이다', () => {
    expect(modelColor('claude-opus-4')).toBe(modelColor('claude-opus-4'));
    expect(MODEL_PALETTE).toContain(modelColor('gpt-5'));
  });
  it("'기타'는 전용 색이다", () => expect(modelColor(OTHER_MODEL_LABEL)).toBe('#8a7dff'));
  it('이름이 다르면 색이 갈린다', () =>
    expect(new Set(['a', 'b', 'c', 'd', 'e', 'f'].map(modelColor)).size).toBeGreaterThan(1));
});
describe('잔디 단계', () => {
  it('비율에 따라 0~5단계를 고른다', () => {
    expect(contributionLevel(0, 100)).toBe(0);
    expect(contributionLevel(5, 0)).toBe(0);
    expect(contributionLevel(1, 100)).toBe(1);
    expect(contributionLevel(21, 100)).toBe(2);
    expect(contributionLevel(80, 100)).toBe(4);
    expect(contributionLevel(81, 100)).toBe(5);
    expect(contributionLevel(100, 100)).toBe(5);
  });
  it('최근 365일 중 사용한 날만 센다', () => {
    const daily = [
      { date: '2025-12-04', tokens: 7, costUsd: 0 }, // 365일 전: 제외
      { date: '2025-12-05', tokens: 5, costUsd: 0 }, // 364일 전: 포함
      { date: '2026-12-01', tokens: 0, costUsd: 0 },
      { date: '2026-12-04', tokens: 10, costUsd: 0 }
    ];
    expect(activeDayCount(daily, '2026-12-04')).toBe(2);
    expect(latestActiveDate(daily)).toBe('2026-12-04');
    expect(latestActiveDate([{ date: '2026-12-01', tokens: 0, costUsd: 0 }])).toBeNull();
  });
});
describe('누적 차트 계산', () => {
  it('뒤쪽 이동 평균을 만든다', () => {
    const out = smoothSeries([7, 0, 0, 0, 0, 0, 0, 7], 7);
    [7, 3.5, 7 / 3, 1.75, 1.4, 7 / 6, 1, 1].forEach((v, i) => expect(out[i]).toBeCloseTo(v));
  });
  it('모델 층을 아래부터 쌓고 0만 있어도 NaN이 없다', () => {
    const layers = buildStackLayers({
      models: ['a', 'b'],
      points: [
        { date: 'd1', values: [1, 2] },
        { date: 'd2', values: [3, 4] },
        { date: 'd3', values: [0, 0] }
      ]
    });
    expect(layers.map((l) => l.model)).toEqual(['a', 'b']);
    expect(layers[1].points[1]).toEqual({ date: 'd2', y0: 3, y1: 7 });
    expect(layers.flatMap((l) => l.points).every((p) => Number.isFinite(p.y0) && Number.isFinite(p.y1))).toBe(true);
    expect(stackMax(layers)).toBe(7);
  });
  it('60일이 넘으면 7일 평균으로 부드럽게 만든다', () => {
    const points = Array.from({ length: 61 }, (_, i) => ({ date: `d${i}`, values: [i === 60 ? 70 : 0] }));
    expect(buildStackLayers({ models: ['a'], points })[0].points[60].y1).toBeCloseTo(10);
  });
});
describe('모션', () => {
  it('ease-out으로 값을 이어 바꾸고 끝나면 목표값이다', () => {
    expect(tweenValue(0, 100, 0, 900)).toBe(0);
    expect(tweenValue(0, 100, 450, 900)).toBeCloseTo(87.5);
    expect(tweenValue(0, 100, 900, 900)).toBe(100);
    expect(tweenValue(40, 10, 5000, 500)).toBe(10);
  });
});
it('날짜 제목을 한국어로 만든다', () => expect(formatDayTitle('2026-12-01')).toBe('12월 1일 화요일'));
```

- [ ] **Step 3: 실패 확인**

`npx vitest run tests/shared/visuals.test.ts`. 모듈이 없어서 FAIL이어야 한다.

- [ ] **Step 4: 구현**
  - `modelColor`: 이름을 FNV-1a 32비트로 해시한 뒤 `MODEL_PALETTE[hash % 10]`을 고른다. 이름이 `OTHER_MODEL_LABEL`이면 `OTHER_MODEL_COLOR`를 돌려준다.
  - `contributionLevel`: 비율 경계는 `>0.8`→5, `>0.6`→4, `>0.4`→3, `>0.2`→2, `>0`→1이다.
  - `activeDayCount`: `todayKey`의 364일 전부터 `todayKey`까지(`shiftDateKey` 사용) `tokens > 0`인 날만 센다.
  - `smoothSeries`: 앞쪽에 값이 7개가 안 되면 있는 값만으로 평균을 낸다.
  - `buildStackLayers`: `points.length > SMOOTH_THRESHOLD_DAYS`이면 모델마다 `smoothSeries(…, 7)`을 먼저 적용한다. 색은 `modelColor(model)`이다.
  - `tweenValue`: 경과 비율을 0~1로 자르고 `easeOutCubic`을 적용한다.

- [ ] **Step 5: 통과 확인**

`npx vitest run tests/shared/visuals.test.ts`는 PASS. `npm run lint`도 통과해야 한다.

- [ ] **Step 6: 커밋**

`git add -A && git commit -m "기능: 개편 화면용 색, 잔디 단계, 누적 차트, 모션 계산 함수 추가"`

---

### Task 2: 테마, 글꼴, 머리글, 애니메이션 키프레임, UI 기본 컴포넌트 추가

**Files:**
- Modify: `package.json`, `package-lock.json`(의존성), `src/app/globals.css`, `src/app/layout.tsx`
- Create: `src/components/ui/tabs.tsx`, `src/components/ui/switch.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/segmented.tsx`, `src/components/SiteHeader.tsx`
- Test: `tests/components/ui.test.ts`(추가)

**Interfaces:**
- Produces: Tailwind 클래스 `animate-fade-up`(300ms), `animate-cell-in`(380ms), `animate-reveal-x`(1100ms), `animate-grow-x`(700ms), `animate-fade-in`(250ms). 모두 `cubic-bezier(.2,.7,.2,1) both`이고 `@theme`의 `--animate-*`로 정의한다.
  - `reveal-x`는 `clip-path: inset(0 100% 0 0)`에서 `inset(0)`으로 바뀐다.
  - `grow-x`는 `scaleX(0)`에서 시작하고 `transform-origin: left`이다.
  - `cell-in`은 `opacity 0, scale(.3)`에서 시작한다.
- Produces: 색 토큰. 기존 이름(`background`, `card`, `primary`, `border`, `muted-foreground`, `canvas`, `panel`, `edge`, `ink`, `dim`, `brand` 등)을 그대로 두고 값만 위 색으로 바꾼다. `--color-panel-2: #0e1014`, `--color-line-strong: #272b33`, `--color-primary-soft: rgba(47,123,255,.14)`, `--color-primary-bright: #6aa6ff`를 추가한다.
- Produces: `--font-sans`를 Figtree 변수와 Pretendard 변수 순서로 설정한다.
- Produces UI 컴포넌트(모두 `data-slot` 속성 부여, PR #1 패턴):
  - `Tabs, TabsList, TabsTrigger, TabsContent`(Radix Tabs). 선택된 탭 아래 밑줄이 이동한다.
  - `Switch`(Radix Switch, `role="switch"`)
  - `Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose`(Radix Dialog)
  - `SegmentedControl<T extends string>({ value: T; options: { value: T; label: string; href?: string }[]; onValueChange?: (v: T) => void; 'aria-label': string; className?: string })`. `href`가 있으면 `next/link`로 렌더링하고 서버 컴포넌트에서도 쓸 수 있다. 선택 항목에 `data-state="on"`을 붙인다.
- Produces: `SiteHeader()`
  - 로고(파란 사각 + "TokenStats")와 "프로젝트" 링크, 오른쪽에 "관리자" 링크
  - sticky, `bg-black/55 backdrop-blur`, 아래 선
  - `layout.tsx`가 이 컴포넌트를 쓴다. `main` 최대 폭은 `max-w-6xl`이다.

- [ ] **Step 1: 의존성 설치**

`npm install @fontsource-variable/figtree pretendard @radix-ui/react-tabs @radix-ui/react-switch @radix-ui/react-dialog`

이어서 `ls node_modules/@fontsource-variable/figtree/files/ | grep latin-wght-normal`와 `ls node_modules/pretendard/dist/web/variable/woff2/`로 실제 woff2 파일 이름을 확인한다.

- [ ] **Step 2: 실패하는 테스트 추가** (`tests/components/ui.test.ts`)

```ts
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
```

- [ ] **Step 3: 실패 확인**

`npx vitest run tests/components/ui.test.ts`. 모듈이 없어서 FAIL이어야 한다.

- [ ] **Step 4: 구현**
  - `globals.css`: 토큰 값과 키프레임을 넣는다. `body` 배경은 `#000`에 화면 위쪽 파란 빛 번짐 하나(`radial-gradient(ellipse at top, rgba(47,123,255,.16), transparent 40rem)`)다. 숫자 요소에 쓸 수 있도록 `font-variant-numeric: tabular-nums` 유틸을 쓴다.
  - 같은 파일에 다음 규칙을 넣는다.
    ```css
    @media (prefers-reduced-motion: reduce) {
      *, ::before, ::after { animation: none !important; transition: none !important; }
    }
    ```
  - `layout.tsx`에서 `localFont`를 두 번 호출한다. Figtree woff2와 PretendardVariable.woff2를 쓰고, `src`는 `../../node_modules/...` 상대 경로, `variable: '--font-figtree'`와 `'--font-pretendard'`, `display: 'swap'`이다. `html`에 두 `variable` 클래스를 붙인다.
  - UI 컴포넌트를 만든다. Dialog 오버레이와 내용에는 `animate-fade-in`을 쓴다.

- [ ] **Step 5: 통과와 빌드 확인**

`npx vitest run tests/components/ui.test.ts`는 PASS, `npm run lint`는 통과다. `npm run build`도 성공해야 한다. 글꼴이 네트워크 없이 처리되는지 확인한다.

- [ ] **Step 6: 커밋**

`git commit -am "화면 개선: Tokscale 스타일 테마, 글꼴, 머리글, 애니메이션과 탭/스위치/대화상자 컴포넌트 추가"`. 새 파일은 먼저 `git add`한다.

---

### Task 3: 대표 이미지 저장과 API

**Files:**
- Modify: `src/server/db/client.ts`(SCHEMA에 테이블 추가), `src/server/projects/repository.ts`, `src/server/http/handlers.ts`, `src/shared/types.ts`
- Create: `src/server/projects/icons.ts`, `src/shared/projectIcon.ts`, `src/app/api/projects/[slug]/icon/route.ts`(GET), `src/app/api/admin/projects/[slug]/icon/route.ts`(PUT, DELETE)
- Test: `tests/server/icons.test.ts`

**Interfaces:**
- Produces (`types.ts`): `ProjectGroupInfo.iconUpdatedAt: string | null`, `ProjectSummary.iconUpdatedAt: string | null`.
  - `toGroupInfo`는 `project_group_icons.updated_at`을 LEFT JOIN으로 읽는다. `groupRow`와 `listProjectGroups` 쿼리를 `SELECT g.*, i.updated_at AS icon_updated_at FROM project_groups g LEFT JOIN project_group_icons i ON i.group_id = g.id`로 바꾼다.
  - `buildSummary`는 그룹의 값을 그대로 넘긴다.
- Produces (`src/shared/projectIcon.ts`, 화면에서도 import):
  - `MAX_ICON_BYTES = 524_288`
  - `ICON_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const`, `type IconMime`
  - `projectIconUrl(slug: string, iconUpdatedAt: string | null): string | null`. 결과는 `/api/projects/<encodeURIComponent(slug)>/icon?v=<encodeURIComponent(iconUpdatedAt)>`이고, 값이 없으면 `null`이다.
- Produces (`src/server/projects/icons.ts`):
  - `detectImageMime(bytes: Uint8Array): IconMime | null`
    - PNG는 `89 50 4E 47 0D 0A 1A 0A`
    - JPEG는 `FF D8 FF`
    - WebP는 0–3바이트가 `RIFF`이고 8–11바이트가 `WEBP`
  - `setProjectIcon(db: Db, slug: string, bytes: Uint8Array, now?: string): ProjectGroupInfo`. 프로젝트가 없으면 `not_found`, 크기 초과면 `image_too_large`, 형식이 틀리면 `unsupported_image`를 던진다. 크기 검사를 먼저 한다. 저장은 UPSERT다.
  - `deleteProjectIcon(db: Db, slug: string): ProjectGroupInfo`. 이미지가 없어도 성공한다. 프로젝트가 없으면 `not_found`다.
  - `getProjectIcon(db: Db, slug: string): { mime: IconMime; data: Buffer; updatedAt: string } | null`
- Modify: `RepositoryError` code에 `'invalid_date' | 'unsupported_image' | 'image_too_large'`를 추가한다. `errorResponse`는 `unsupported_image`를 415, `image_too_large`를 413으로 바꾼다. `invalid_date`는 기존 기본값대로 400이다.
- Produces (`handlers.ts`):
  - `handleAdminPutProjectIcon(db, slug, request): Promise<Response>`. 본문은 `request.arrayBuffer()`로 읽는다. `content-type` 헤더는 판별에 쓰지 않는다. 성공하면 `{ project }`를 돌려준다.
  - `handleAdminDeleteProjectIcon(db, slug, request): Response`. 성공하면 `{ project }`를 돌려준다.
  - `handleGetProjectIcon(db, slug, request): Response`
    - 없는 프로젝트나 이미지는 404, 비공개이고 관리자가 아니면 403
    - 헤더: `content-type`=저장된 mime, `x-content-type-options: nosniff`, `content-security-policy: default-src 'none'`
    - `cache-control`: 공개 프로젝트이고 `v` 값이 현재 `updatedAt`과 같으면 `public, max-age=31536000, immutable`, 그 밖에는 `private, no-cache`
  - 관리자 핸들러는 모두 `requireAdmin`으로 시작한다(아니면 401).
- 테이블: 설계 문서의 `project_group_icons` SQL을 그대로 SCHEMA 끝에 추가한다.

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/server/icons.test.ts`)

준비는 다음과 같다.
- `beforeEach`에서 `ADMIN_PASSWORD='hunter2'`, `createDb(':memory:')`를 쓴다.
- 공개 프로젝트 `App`(folders `['app']`)과 비공개 프로젝트 `Secret`(folders `['secret']`)을 만든다. 폴더는 없어도 된다. 만들 수 없으면 handlers.test.ts처럼 `ingestHubStatsSnapshot`으로 폴더를 넣는다.
- 바이트는 `PNG = Uint8Array.of(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0)`, `JPEG = Uint8Array.of(0xff,0xd8,0xff,0xe0,0,0)`, `WEBP = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ')`, `SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')`, `GIF = new TextEncoder().encode('GIF89a......')`다.
- 관리자 쿠키는 handlers.test.ts의 `adminCookie()`와 같은 방식으로 만든다.

테스트 이름과 단언:
- `'PNG, JPEG, WebP만 형식으로 인식한다'`: `detectImageMime`이 세 형식을 각각 맞히고, SVG와 GIF는 `null`이다.
- `'관리자가 올린 이미지를 저장하고 iconUpdatedAt을 채운다'`: PUT(content-type `image/png`, body PNG)이 200이고 `project.iconUpdatedAt`이 문자열이다. `getProjectGroup(db,'app')!.iconUpdatedAt`도 같은 값이다.
- `'형식을 속인 파일과 SVG는 415로 거부한다'`: content-type이 `image/png`인 GIF와 content-type이 `image/svg+xml`인 SVG가 모두 415다.
- `'512KB를 넘으면 413, 딱 512KB는 허용한다'`: PNG 머리를 붙인 길이 524_289 바이트는 413, 524_288은 200이다.
- `'관리자가 아니면 업로드와 삭제가 401이다'`
- `'없는 프로젝트는 404다'`: PUT과 GET 모두 404다.
- `'이미지 응답에 형식, nosniff, CSP 헤더를 붙인다'`: GET의 content-type이 `image/png`이고 `x-content-type-options`가 `nosniff`, CSP가 `default-src 'none'`이다. 본문 바이트는 PNG와 같다.
- `'v 값이 맞는 공개 이미지만 오래 캐시한다'`: `?v=<iconUpdatedAt>`는 `public, max-age=31536000, immutable`이고, `?v=old`와 v 없음은 `private, no-cache`다.
- `'비공개 프로젝트 이미지는 관리자만 본다'`: 관리자가 아니면 403, 관리자는 200에 `private, no-cache`다.
- `'프로젝트를 지우면 이미지도 지워진다'`: `deleteProjectGroup` 후 `SELECT COUNT(*) FROM project_group_icons`가 0이다.
- `'슬러그를 바꿔도 이미지가 유지된다'`(리뷰 집중 1): `updateProjectGroup(db,'app',{slug:'app2'})` 후 `getProjectIcon(db,'app2')`가 null이 아니고, 새 슬러그로 GET하면 200이다.
- `'DELETE로 이미지를 지우면 iconUpdatedAt이 null이 된다'`

- [ ] **Step 2: 실패 확인**

`npx vitest run tests/server/icons.test.ts`. FAIL이어야 한다.

- [ ] **Step 3: 구현**

스키마, `icons.ts`, `projectIcon.ts`, 저장소 변경, 핸들러, 라우트 두 개를 만든다. 라우트는 기존 `[slug]/route.ts`와 같은 형태로 쓴다(`runtime='nodejs'`, `dynamic='force-dynamic'`, `ctx.params`를 await). GET 응답 본문은 `new Uint8Array(icon.data)`다.

- [ ] **Step 4: 통과 확인**

`npx vitest run`(전체), `npm run lint`. 기존 테스트에서 `toEqual`로 비교하는 객체에 `iconUpdatedAt: null`이 필요하면 기대값에 추가한다.

- [ ] **Step 5: 커밋**

`git commit -m "기능: 프로젝트 대표 이미지 업로드와 조회 API 추가"`

---

### Task 4: 모델별 일별 추이(`modelTrend`)

**Files:**
- Modify: `src/server/projects/repository.ts`, `src/shared/types.ts`
- Test: `tests/server/day-and-trend.test.ts`(새 파일, Task 5와 함께 씀)

**Interfaces:**
- Consumes: Task 1의 `ModelTrend`, `OTHER_MODEL_LABEL`
- Produces: `ProjectDetail.modelTrend: ModelTrend`. 내부 함수는 `modelTrend(db, folders, range: { from: string; to: string }, resolve): ModelTrend`이다.
  - 입력은 `getProjectDetail`의 `trendRange` 결과다.
  - `raw_folder_daily`의 `date, models`를 읽고 `addInto(…, resolve)`로 별칭을 적용한다.
  - 범위 전체 합계로 상위 5개를 고른다. 같은 값이면 이름순이다.
  - 나머지가 0보다 크면 `OTHER_MODEL_LABEL`을 마지막에 붙인다.
  - 범위의 모든 날짜를 0으로 채운다. 날짜 배열은 `detail.trend`와 같다.

- [ ] **Step 1: 실패하는 테스트 작성**

준비(`tests/server/day-and-trend.test.ts`):
- `insertDaily(db, { device = 'd1', date, folder = 'app', tokens = 0, costUsd = 0, unpriced = 0, clients = {}, models = {} })`는 `raw_folder_daily`에 직접 INSERT한다. `label`은 folder, `source`는 `'test'`, `updated_at`은 고정 ISO 값이다.
- `insertSession(db, {...})`는 `raw_sessions`에 직접 INSERT한다.
- `TODAY = '2026-12-04'`. 공개 프로젝트 `App`(folders `['app']`)을 만든다. `createProjectGroup`의 폴더 검증을 통과하는지 확인한다.

```ts
it('상위 5개 모델과 기타를 차트 범위 합계로 나눈다', () => {
  // 2026-12-01: m1 600, m2 500, m3 400, m4 300, m5 200, m6 100, m7 50
  const detail = getProjectDetail(db, 'app', 'last30', { todayKey: TODAY, now })!;
  expect(detail.modelTrend.models).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', '기타']);
  expect(detail.modelTrend.points.map((p) => p.date)).toEqual(detail.trend.map((p) => p.date));
  expect(detail.modelTrend.points.find((p) => p.date === '2026-12-01')!.values).toEqual([600, 500, 400, 300, 200, 150]);
});
it('모델이 정확히 5개면 기타가 없다', ...); // models 길이 5, '기타' 미포함
it("'오늘'을 골라도 30일 범위 합계로 순위를 정한다", ...); // 11-20에 큰 m9, 오늘엔 m1만 → period 'today'에서 models[0] === 'm9'
it('모델 별칭을 적용해 합친다', ...); // setModelAliasSettings({revision:1, modelAliases:{'m1-old':'m1'}, modelAliasGrouping:'off'}) → m1 값이 합쳐짐
```

- [ ] **Step 2: 실패 확인**

`npx vitest run tests/server/day-and-trend.test.ts`. FAIL이어야 한다.

- [ ] **Step 3: 구현**

`getProjectDetail`에 `modelTrend`를 추가한다.

- [ ] **Step 4: 통과 확인**

`npx vitest run && npm run lint`

- [ ] **Step 5: 커밋**

`git commit -m "기능: 상세 데이터에 모델별 일별 추이 추가"`

---

### Task 5: 하루 상세 API

**Files:**
- Modify: `src/server/projects/repository.ts`, `src/server/http/handlers.ts`
- Create: `src/app/api/projects/[slug]/days/[date]/route.ts`
- Test: `tests/server/day-and-trend.test.ts`(추가), `tests/server/handlers.test.ts`(추가)

**Interfaces:**
- Consumes: Task 1의 `DayDetail`. Task 3의 `RepositoryError` code `'invalid_date'`.
- Produces (repository):
  - `isValidDayKey(date: string, todayKey: string): boolean`
    - 형식은 `YYYY-MM-DD`다. 실제 날짜여야 하며 `new Date` 왕복 결과가 같아야 한다.
    - 범위는 `shiftDateKey(todayKey, -(HEATMAP_DAYS - 1))` 이상, `todayKey` 이하다.
  - `getDayDetail(db: Db, slug: string, date: string, options: DetailOptions = {}): DayDetail | null`
    - 프로젝트가 없으면 null이다. 날짜가 틀리면 `RepositoryError('invalid_date', '날짜가 올바르지 않거나 범위를 벗어났습니다')`를 던진다.
    - 합계는 `raw_folder_daily`의 `date = ?` 행을 `aggregateRows`로 구하고, 모델에 별칭을 적용한다.
    - 메시지 수는 `raw_sessions`의 `SUM(message_count)`다.
    - `tokenComponents`와 `recentSessions`는 `{ from: date, to: date }` 범위로 재사용한다.
    - `models`와 `clients`는 `ranked`로 정렬한다.
    - 관리자가 아니면 `folderLabel`과 `deviceId`를 비운다.
- Produces (handlers): `handleGetProjectDayApi(db: Db, slug: string, date: string, request: Request): Response`
  - 404/403 규칙은 `handleGetProjectDetailApi`와 같다. 확인 순서는 프로젝트 존재 → 비공개 접근 → 날짜다.
  - `todayKey`는 `todayKeyFor()`를 쓴다.
  - `RepositoryError`는 `errorResponse`로 처리해 400이 된다.
- 라우트: `ctx.params`는 `{ slug, date }`다.

- [ ] **Step 1: 실패하는 테스트 작성**

준비: `2026-12-01`에 데이터를 넣는다.
- `insertDaily` d1: tokens 600, cost 0.6, clients `{claude:600}`, models `{'claude-opus-4':600}`
- `insertDaily` d2: tokens 400, cost 0.4, unpriced 100, clients `{codex:400}`, models `{'gpt-5':400}`
- 세션 s1(d1): claude, total 600, messages 5, input 100, output 200, cacheRead 250, cacheWrite 50, reasoning 30, folder_label `'app'`
- 세션 s2(d2): codex, total 400, messages 3, input 300, output 100

```ts
it('하루 합계, 토큰 종류, 모델, 클라이언트, 세션을 돌려준다', () => {
  const day = getDayDetail(db, 'app', '2026-12-01', { todayKey: TODAY, includeAdminFields: true })!;
  expect(day.tokens).toBe(1000);
  expect(day.costUsd).toBeCloseTo(1);
  expect(day.unpricedTokens).toBe(100);
  expect(day.messageCount).toBe(8);
  expect(day.tokenComponents).toEqual({ inputTokens: 400, outputTokens: 300, cacheReadTokens: 250, cacheWriteTokens: 50, reasoningTokens: 30, measuredTokens: 1000 });
  expect(day.models).toEqual([{ model: 'claude-opus-4', tokens: 600, share: 0.6 }, { model: 'gpt-5', tokens: 400, share: 0.4 }]);
  expect(day.clients.map((c) => c.client)).toEqual(['claude', 'codex']);
  expect(day.sessions).toHaveLength(2);
  expect(day.sessions.some((s) => s.folderLabel === 'app')).toBe(true);
});
it('관리자가 아니면 세션의 폴더와 기기를 지운다', ...); // includeAdminFields 생략 → 모든 세션 folderLabel '' deviceId ''
it('기록이 없는 날은 0과 빈 목록이다', ...); // '2026-11-20' → tokens 0, models [], sessions [], messageCount 0
it('날짜 경계를 검사한다', () => {           // 리뷰 집중 2
  expect(isValidDayKey('2026-12-04', TODAY)).toBe(true);
  expect(isValidDayKey('2025-11-29', TODAY)).toBe(true);   // 370일 전
  expect(isValidDayKey('2025-11-28', TODAY)).toBe(false);
  expect(isValidDayKey('2026-12-05', TODAY)).toBe(false);
  expect(isValidDayKey('2026-02-30', TODAY)).toBe(false);
  expect(isValidDayKey('abc', TODAY)).toBe(false);
  expect(() => getDayDetail(db, 'app', '2026-12-05', { todayKey: TODAY })).toThrow(RepositoryError);
});
```

`handlers.test.ts`에 추가할 테스트(`'HTTP 핸들러'` describe 안):
- `'하루 상세는 잘못된 날짜에 400, 없는 프로젝트에 404, 비공개에 403이다'`: 날짜는 `todayKeyFor()` 결과와 `'abc'`를 쓴다. 비공개 프로젝트는 `updateProjectGroup(db,'app',{isPublic:false})`로 만든다.
- `'하루 상세 응답에 날짜와 합계가 들어 있다'`: 오늘 날짜로 200이고 `body.date === todayKeyFor()`다.

- [ ] **Step 2: 실패 확인**

`npx vitest run tests/server`. FAIL이어야 한다.

- [ ] **Step 3: 구현**

repository 함수, 핸들러, 라우트를 만든다.

- [ ] **Step 4: 통과 확인**

`npx vitest run && npm run lint`

- [ ] **Step 5: 커밋**

`git commit -m "기능: 잔디 날짜별 하루 상세 API 추가"`

---

### Task 6: 대표 이미지 표시 컴포넌트와 모션 훅

**Files:**
- Create: `src/components/ProjectIcon.tsx`, `src/components/motion/usePrefersReducedMotion.ts`, `src/components/motion/useCountUp.ts`, `src/components/motion/useIntroPhase.ts`, `src/components/motion/AnimatedNumber.tsx`
- Test: `tests/components/project-icon.test.ts`

**Interfaces:**
- Consumes: Task 3의 `projectIconUrl`. Task 1의 `tweenValue`, `COUNT_UP_MS`, `VALUE_CHANGE_MS`, `INTRO_MS`.
- Produces:
  - `ProjectIcon({ name: string; slug: string; iconUpdatedAt: string | null; size?: number /* 기본 48 */; className?: string })`
    - 이미지가 있으면 `<img src={projectIconUrl(...)} alt="{name} 대표 이미지" width height>`를 렌더링한다. 모서리는 `size/4`px다.
    - 없으면 이름 첫 글자를 보여준다. 글자는 `Array.from(name.trim())[0]?.toUpperCase() ?? '?'`이고, 배경은 `linear-gradient(135deg,#1a1d24,#0e1014)` 타일, 속성은 `aria-hidden`이다.
    - `<img>` 로드에 실패하면(`onError`) 대체 타일로 바꾼다. 그래서 `'use client'`다.
  - `usePrefersReducedMotion(): boolean`. `matchMedia('(prefers-reduced-motion: reduce)')`를 구독하고, 서버에서는 false다.
  - `useCountUp(target: number, options?: { animateOnMount?: boolean }): number`
    - 처음 마운트할 때 `animateOnMount`가 true면 0에서 target까지 `COUNT_UP_MS`(900ms) 동안 올라간다.
    - 이후 target이 바뀌면 현재 값에서 새 값까지 `VALUE_CHANGE_MS`(500ms) 동안 바뀐다.
    - 동작 줄이기 설정이 켜져 있으면 바로 target이다. 서버 렌더 값은 target이다.
  - `useIntroPhase(): boolean`. 마운트 후 `INTRO_MS`(1200ms) 동안 true이고 그 뒤 false다. 서버 렌더와 첫 클라이언트 렌더는 true다.
  - `AnimatedNumber({ value: number; format: (n: number) => string; animateOnMount?: boolean; className?: string })`. `format(Math.round(useCountUp(...)))`을 `<span className="tabular-nums">`로 렌더링하고 `title`은 `format(value)`다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('대표 이미지가 있으면 버전이 붙은 주소로 이미지를 그린다', () => {
  const html = renderToStaticMarkup(createElement(ProjectIcon, { name: 'App', slug: 'app', iconUpdatedAt: '2026-12-04T00:00:00.000Z' }));
  expect(html).toContain('src="/api/projects/app/icon?v=2026-12-04T00%3A00%3A00.000Z"');
  expect(html).toContain('alt="App 대표 이미지"');
});
it('대표 이미지가 없으면 첫 글자 타일을 그린다', () => {
  const html = renderToStaticMarkup(createElement(ProjectIcon, { name: '토큰 앱', slug: 't', iconUpdatedAt: null }));
  expect(html).not.toContain('<img');
  expect(html).toContain('>토<');
});
it('숫자는 서버 렌더에서 최종 값으로 보인다', () => {
  const html = renderToStaticMarkup(createElement(AnimatedNumber, { value: 1234, format: String, animateOnMount: true }));
  expect(html).toContain('1234');
});
```

- [ ] **Step 2: 실패 확인 → Step 3: 구현 → Step 4: 통과 확인**

`npx vitest run tests/components/project-icon.test.ts && npm run lint`

- [ ] **Step 5: 커밋**

`git commit -m "기능: 대표 이미지 표시 컴포넌트와 카운트업·진입 연출 훅 추가"`

---

### Task 7: 잔디 컴포넌트(2D/3D, 날짜 선택)와 홈용 작은 잔디

**Files:**
- Create: `src/components/charts/ContributionGraph.tsx`, `src/components/charts/MiniHeatmap.tsx`
- Test: `tests/components/charts.test.ts`

**Interfaces:**
- Consumes: `buildHeatmapGrid`(주와 월 배치만 사용, 단계는 다시 계산). Task 1의 `contributionLevel`, `CONTRIBUTION_COLORS`, `formatDayTitle`. 기존 `formatTokens`.
- Produces:
  - `ContributionGraph({ daily: DailyPoint[]; todayKey: string; mode: '2d' | '3d'; selectedDate: string | null; onSelectDate?: (date: string) => void; intro?: boolean; weeks?: number /* 53 */ })`
    - 2D는 SVG `rect`이고, 칸 12px, 간격 3px, 모서리 2.5px, 위에 월 라벨이 붙는다.
    - 미래 날짜는 그리지 않는다.
    - 각 칸에는 `data-date`, `data-level`, `role="button"`, `tabIndex={0}`, `aria-label="{formatDayTitle} · {formatTokens} 토큰"`, `aria-pressed`를 붙인다.
    - Enter와 Space로 선택한다. 선택한 칸에는 흰 테두리(`stroke="#fff"`)를 그린다.
    - 마우스를 올리면 날짜와 토큰을 담은 툴팁(절대 위치 div)을 보여준다.
    - `intro`일 때 칸마다 `animate-cell-in`을 쓰고, `animationDelay = (week / weeks) * 600ms`로 왼쪽부터 물결처럼 나타난다.
    - 3D는 목업 `data.js`의 `heatmap3d`처럼 낮은 각도로 투영한다. 칸마다 `<g data-date>` 안에 윗면, 왼면, 오른면 `polygon` 세 개를 두고, 높이는 토큰에 비례한다. 날짜 선택 동작은 2D와 같다.
  - `MiniHeatmap({ daily: DailyPoint[]; todayKey: string; weeks?: number /* 16 */; intro?: boolean })`
    - CSS grid(세로 7행, 칸 8px, 간격 2px)다. 칸마다 `data-level`을 붙이고 미래 날짜는 투명 칸이다.
    - `intro`일 때 `animate-cell-in`이고 지연은 `week * 18ms`다.

- [ ] **Step 1: 실패하는 테스트 작성**

준비: `daily`는 `2025-11-29`부터 `TODAY='2026-12-04'`까지 매일이고, `2026-12-01`만 500 토큰이다.

```ts
it('2D 잔디는 지나간 날마다 선택 가능한 칸을 그리고 선택 칸을 하나 표시한다', () => {
  const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '2d', selectedDate: '2026-12-01' });
  const pastCells = buildHeatmapGrid(daily, TODAY, 53).weeks.flat().filter((c) => !c.future).length;
  expect(html.match(/data-date="/g)).toHaveLength(pastCells);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toContain('data-date="2026-12-01" data-level="5"');
  expect(html).toContain('12월 1일 화요일');
});
it('3D 잔디는 칸마다 면 세 개를 그린다', ...);  // polygon 수 === pastCells * 3
it('진입 연출 중에만 칸 애니메이션 클래스를 붙인다', ...); // intro true → 'animate-cell-in' 포함, false → 미포함
it('홈 작은 잔디는 16주 칸을 그린다', ...);    // data-level= 개수 === 16*7, 사용량 0이어도 NaN 없음
```

`render`는 `renderToStaticMarkup(createElement(C, props))` 도우미다. 속성 순서에 기대는 단언이 깨지면 정규식으로 바꾼다.

- [ ] **Step 2–4: 실패 확인 → 구현 → 통과 확인**

`npx vitest run tests/components/charts.test.ts && npm run lint`

- [ ] **Step 5: 커밋**

`git commit -m "기능: 파란 잔디(2D/3D, 날짜 선택)와 홈용 작은 잔디 컴포넌트 추가"`

---

### Task 8: 모델별 누적 영역 차트, 토큰 구성 막대, 순위 목록

**Files:**
- Create: `src/components/charts/ModelStackChart.tsx`, `src/components/charts/TokenMixBar.tsx`, `src/components/charts/RankingList.tsx`
- Test: `tests/components/charts.test.ts`(추가)

**Interfaces:**
- Consumes: Task 1의 `buildStackLayers`, `stackMax`, `TOKEN_KIND_COLORS`, `modelColor`. 기존 `formatTokens`, `formatPercent`.
- Produces:
  - `ModelStackChart({ trend: ModelTrend; intro?: boolean; height?: number /* 240 */ })`
    - SVG `viewBox` 폭은 1000으로 고정하고 `preserveAspectRatio="none"`이다.
    - 층마다 `<path data-model fill={color} fillOpacity=.85>`를 그린다. 위쪽 경계선은 같은 색 1.5px 선이다.
    - y축 눈금 4개(`formatTokens`)와 x축 날짜 라벨 5개를 둔다.
    - 마우스를 올리면 세로 안내선과 툴팁(날짜, 모델별 값, 합계)이 마우스를 따라간다.
    - 아래에 범례(색 점과 이름)를 둔다.
    - `intro`일 때 그래프 묶음에 `animate-reveal-x`를 쓴다.
    - 모델이 없거나 합이 0이면 SVG 대신 `이 기간의 모델 데이터가 없습니다.`를 보여준다.
  - `TokenMixBar({ components: TokenComponents; intro?: boolean })`
    - 4가지 합이 0이면 `이 기간의 세션 데이터가 없습니다.`를 보여준다.
    - 한 줄 막대(높이 10px)에 `data-kind="input|output|cacheRead|cacheWrite"` 칸 4개를 둔다.
    - 범례 5칸: 4가지는 값과 `formatPercent`, 추론은 값만이다.
    - `intro`일 때 막대에 `animate-grow-x`를 쓴다.
  - `RankingList({ items: { name: string; tokens: number; share: number; color?: string }[]; emptyText: string; intro?: boolean })`
    - 행은 순위 번호, 색 표시(`color`가 없으면 강조색), 이름(말줄임), 토큰, 비율, 비율 막대 순이다.
    - `intro`일 때 막대에 `animate-grow-x`를 쓴다.

- [ ] **Step 1: 실패하는 테스트 추가**

```ts
it('누적 차트는 모델마다 층 하나를 그리고 범례를 붙인다', ...); // trend models ['a','b','기타'] → data-model= 3개, '기타' 텍스트, NaN 미포함
it('누적 차트는 데이터가 없으면 빈 상태 문구를 보여준다', ...); // models [] 와 values 전부 0 두 경우
it('토큰 구성은 4가지만 비율에 넣고 추론은 값만 보여준다', () => {
  const html = render(TokenMixBar, { components: { inputTokens: 100, outputTokens: 100, cacheReadTokens: 200, cacheWriteTokens: 0, reasoningTokens: 50, measuredTokens: 400 } });
  expect(html.match(/data-kind="/g)).toHaveLength(4);
  expect(html).toContain(formatPercent(0.25));
  expect(html).toContain(formatPercent(0.5));
  expect(html).toContain('추론');
  expect(html).not.toContain(formatPercent(50 / 400));
});
it('토큰 구성은 세션 데이터가 없으면 빈 상태 문구다', ...);
it('순위 목록은 번호와 비율을 보여주고 비면 안내 문구를 보여준다', ...);
```

- [ ] **Step 2–4: 실패 확인 → 구현 → 통과 확인**

`npx vitest run tests/components/charts.test.ts && npm run lint`

- [ ] **Step 5: 커밋**

`git commit -m "기능: 모델별 누적 영역 차트, 토큰 구성 막대, 순위 목록 컴포넌트 추가"`

---

### Task 9: 프로젝트 상세 페이지 조립

**Files:**
- Create: `src/components/project/ProjectDetailView.tsx`, `ProjectHero.tsx`, `ActivityPanel.tsx`, `DayBreakdownPanel.tsx`, `ModelTrendPanel.tsx`, `SessionTable.tsx`, `Panel.tsx`(모두 `src/components/project/` 아래)
- Modify: `src/app/p/[slug]/page.tsx`
- Delete: `src/components/ProjectDetailView.tsx`, `src/components/TrendChart.tsx`, `src/components/ActivityHeatmap.tsx`
- Test: `tests/components/project-detail.test.ts`

**Interfaces:**
- Consumes: Task 2, 6, 7, 8의 컴포넌트. Task 4의 `modelTrend`. Task 5의 `getDayDetail`와 `/api/projects/[slug]/days/[date]`. Task 1의 `latestActiveDate`, `activeDayCount`, `formatDayTitle`.
- Produces:
  - `Panel({ title?: string; description?: string; right?: ReactNode; className?: string; children })`. 패널은 `bg-panel border-border rounded-[14px]`이고 머리말은 제목 15px semibold, 설명 12.5px 보조색이다.
  - `ProjectDetailView({ initial: ProjectDetail; initialDay: DayDetail | null; initialDate: string; todayKey: string; isAdmin: boolean })`
    - 상태: `detail`, `period`, `currency`, `selectedDate`, `day`, `heatmapMode: '2d'|'3d'`, `dayLoading`, `error`
    - 진입 연출 여부는 `useIntroPhase()`로 정한다.
    - 기간을 바꾸면 기존처럼 `/api/projects/<slug>?period=`를 요청한다.
    - 날짜를 바꾸면 `/api/projects/<slug>/days/<date>`를 요청한다.
    - 두 요청 모두 effect에서 `AbortController`로 이전 요청을 취소한다(리뷰 집중 5).
    - 화폐는 `tokenstats:currency`로 저장한다(기존과 같음).
  - 섹션 순서는 설계 문서 "프로젝트 상세" 1~9번이다. 7번 순위는 `RankingList` 두 개다. 모델 목록에는 `color: modelColor(name)`을 넘기고 클라이언트 목록은 강조색이다. "기간별 합계" 섹션은 없앤다.
  - `ProjectHero({ detail: ProjectDetail; todayKey: string; currency: CurrencyCode; intro: boolean })`
    - `ProjectIcon` 52px, 이름, 공개/비공개 `Badge`, 마지막 동기화(`LocalDateTime`)를 둔다.
    - 수치 4칸은 `AnimatedNumber`로 그린다.
      - 토큰: 보조 문구는 `formatTokens(tokens,'full')`
      - 비용: 가격 정보 없는 토큰이 있으면 보조 문구
      - 활동일: `activeDayCount(detail.daily, todayKey)`와 보조 문구 "최근 1년"
      - 활성 시간: `formatDuration`. 보조 문구는 기존 문구 그대로다.
  - `ActivityPanel`: `ContributionGraph`와 2D/3D `SegmentedControl`.
  - `DayBreakdownPanel({ day: DayDetail | null; date: string; loading: boolean; currency: CurrencyCode; isAdmin: boolean })`
    - 제목은 `formatDayTitle(date)`다.
    - `day`가 null이거나 `day.tokens === 0`이고 세션이 없으면 `이 날은 기록된 사용량이 없습니다`를 보여준다.
    - 아니면 다음을 차례로 보여준다.
      - 수치 3칸(총 토큰, 비용, 메시지)
      - 토큰 종류 5칸(`TOKEN_KIND_COLORS` 왼쪽 테두리). 비율 규칙은 TokenMixBar와 같아서 추론은 값만이다.
      - 모델 `RankingList`와 클라이언트 `RankingList` 2열
      - `SessionTable`
    - 높이 변화는 ResizeObserver로 안쪽 높이를 재서 바깥 `div`의 `height`에 `transition: height 300ms`로 준다. 내용은 `key={date}`와 `animate-fade-in`으로 교차 전환한다. `loading`이면 `opacity-60`이다.
  - `SessionTable({ sessions: SessionSummary[]; currency; isAdmin; emptyText: string })`. 열은 기존 최근 세션 표와 같다. 모델 열에는 `modelColor` 점을 붙인다.
  - `ModelTrendPanel`: 제목 "모델별 사용량 추이"와 기간 라벨, `ModelStackChart`. 기간을 바꾸면 `key={period}`와 `animate-fade-in`으로 0.25초 교차 전환한다. 진입 연출(`intro`)은 첫 렌더에서만 쓴다.
- `page.tsx`
  - `initialDate = latestActiveDate(detail.daily) ?? todayKey`
  - `initialDay = getDayDetail(db, slug, initialDate, { includeAdminFields: isAdmin, todayKey })`
  - 비공개 게이트, `notFound`, `generateMetadata`는 그대로 둔다.

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/components/project-detail.test.ts`)

`DayBreakdownPanel`과 `ProjectHero`는 순수 렌더링이 가능하다. 픽스처는 Task 5와 같은 값의 `DayDetail` 객체다.

```ts
it('하루 상세는 날짜 제목, 합계, 토큰 종류, 모델, 세션을 보여준다', ...); // '12월 1일 화요일', formatTokens(1000), '캐시 읽기', 'claude-opus-4', '메시지'
it('기록 없는 날은 안내 문구를 보여준다', ...);   // day null → '이 날은 기록된 사용량이 없습니다'
it('관리자가 아니면 세션 표에 폴더 열이 없다', ...); // isAdmin false → '폴더' 미포함, true → 포함
it('머리말은 활동일과 대표 이미지 대체 타일을 보여준다', ...); // activeDayCount 값, '최근 1년', 'NaN' 미포함
```

- [ ] **Step 2: 실패 확인 → Step 3: 구현**

목업 `detail-a.html` 순서와 스타일을 따른다. 기존 세 파일을 지우고, 다른 곳에서 import하는 곳이 없는지 `grep`으로 확인한다.

- [ ] **Step 4: 통과 확인**

`npx vitest run && npm run lint && npm run build`

- [ ] **Step 5: 커밋**

`git commit -m "화면 개선: 프로젝트 상세를 프로필형 세로 흐름으로 재구성"`. 삭제한 파일은 `git add -A`로 함께 넣는다.

---

### Task 10: 홈 카드 목록

**Files:**
- Create: `src/components/home/ProjectCard.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/components/home.test.ts`

**Interfaces:**
- Consumes: `ProjectIcon`, `MiniHeatmap`, `SegmentedControl`(href 방식), `activeDayCount`, `modelColor`, `todayKeyFor`
- Produces:
  - `ProjectCard({ project: ProjectSummary; todayKey: string; index: number })`. 카드 전체가 `/p/<slug>` 링크다.
    - 위: `ProjectIcon` 48px, 이름, `/slug`
    - 가운데: 큰 토큰 숫자(`formatTokens`)와 "토큰", 오른쪽에 `MiniHeatmap` 16주
    - 아래(얇은 선 아래): 비용, 활동일, 주요 모델(색 점과 이름, 없으면 `—`)
    - 진입 연출은 `animate-fade-up`이고 `animationDelay = Math.min(index, 4) * 40ms`다. 작은 잔디에 `intro`를 넘긴다.
    - 마우스를 올리면 테두리가 `line-strong`으로 바뀌고 살짝 떠오른다(`translateY(-2px)`, 150ms 전환).
  - `page.tsx`
    - `searchParams`의 `period`가 `'last30'`이면 최근 30일, 아니면 `'allTime'`이다.
    - 공개 프로젝트를 토큰 많은 순으로 2열(`sm:grid-cols-2`)로 놓는다.
    - 제목 "프로젝트", 설명 "token-monitor로 모은 프로젝트별 AI 토큰 사용량", 오른쪽에 `SegmentedControl`(`/?period=last30`, `/?period=allTime`)을 둔다.
    - 공개 프로젝트가 없을 때의 문구와 관리자 링크는 기존 그대로다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('카드는 상세 링크, 대체 타일, 토큰, 16주 잔디, 활동일, 주요 모델을 보여준다', () => {
  const html = render(ProjectCard, { project: summaryFixture, todayKey: '2026-12-04', index: 0 });
  expect(html).toContain('href="/p/app"');
  expect(html).toContain(formatTokens(summaryFixture.tokens));
  expect(html.match(/data-level="/g)).toHaveLength(16 * 7);
  expect(html).toContain('활동일');
  expect(html).toContain('claude-opus-4');
  expect(html).not.toContain('NaN');
});
it('주요 모델이 없으면 대시를 보여준다', ...);
```

`summaryFixture`는 `ProjectSummary` 객체다. `daily` 371일 중 3일에 값을 넣고, `models`는 `[{model:'claude-opus-4',tokens:10,share:1}]`, `iconUpdatedAt`은 null이다.

- [ ] **Step 2–4: 실패 확인 → 구현 → 통과 확인**

`npx vitest run && npm run lint`

- [ ] **Step 5: 커밋**

`git commit -m "화면 개선: 홈을 대표 이미지와 작은 잔디가 있는 프로젝트 카드 목록으로 재구성"`

---

### Task 11: 관리자 화면 (동기화 상태 줄, 탭, 대표 이미지 필드, 삭제 확인)

**Files:**
- Create: `src/components/admin/adminTabs.ts`, `SyncStatusBar.tsx`, `ProjectListTab.tsx`, `ProjectEditorTab.tsx`, `IconField.tsx`, `DeleteProjectDialog.tsx`(모두 `src/components/admin/` 아래)
- Modify: `src/components/admin/AdminDashboard.tsx`, `src/components/admin/BannerBuilder.tsx`(스타일만), `src/components/admin/api.ts`, `src/app/admin/page.tsx`
- Delete: `src/components/admin/ProjectGroupManager.tsx`, `src/components/admin/SyncStatusPanel.tsx`
- Test: `tests/components/admin.test.ts`

**Interfaces:**
- Consumes: Task 2의 `Tabs`, `Switch`, `Dialog`. Task 3의 API와 `MAX_ICON_BYTES`, `ICON_MIME_TYPES`, `ProjectIcon`.
- Produces (`adminTabs.ts`):
  - `ADMIN_TABS = ['projects', 'edit', 'banner'] as const`, `type AdminTab`
  - `parseAdminTab(value: unknown): AdminTab`. 기본값은 `'projects'`다.
  - `filterAdminProjects(projects: AdminProject[], query: string): AdminProject[]`. 대소문자를 구분하지 않고 이름, 슬러그, 폴더 라벨에서 찾는다. 빈 검색어면 전체다.
  - `AdminProject` 타입은 이 파일로 옮겨 `AdminProjectInfo`를 다시 내보낸다.
- Produces (`api.ts`):
  - `uploadIcon(slug: string, file: Blob): Promise<{ project: ProjectGroupInfo }>`. `fetch` PUT, `content-type: file.type`, body는 file이다. 실패하면 `ApiError`를 던지며, 413은 "이미지는 512KB 이하여야 합니다", 415는 "PNG, JPEG, WebP 이미지만 올릴 수 있습니다"다.
  - `removeIcon(slug: string): Promise<{ project: ProjectGroupInfo }>`
- Produces (화면):
  - `admin/page.tsx`가 `searchParams.tab`을 `parseAdminTab`으로 읽어 `initialTab`을 넘긴다.
  - `AdminDashboard({ publicBaseUrl, initialProjects, initialFolders, initialStatus, initialTab: AdminTab })`
    - 제목 "관리자"와 로그아웃 버튼, `SyncStatusBar`, `Tabs`(프로젝트(개수) / 프로젝트 편집 / 배너) 순이다.
    - 탭을 바꾸면 `window.history.replaceState(null, '', '?tab=' + tab)`을 호출한다.
    - 상태: `editingSlug: string | null`(null이면 새 프로젝트), `bannerSlug`
    - "수정"은 `editingSlug = slug`, "새 프로젝트"는 `editingSlug = null`로 정하고 편집 탭으로 이동한다. "배너"는 `bannerSlug`를 정하고 배너 탭으로 이동한다.
  - `SyncStatusBar({ initial: SyncStatus; onSynced?: () => void })`
    - 한 줄 패널에 상태 점, 상태 문구("실시간 스트림 연결됨" / "주기적 확인 중" / "HUB_URL 미설정"), Hub 주소, 마지막 동기화, 기기 수, 마지막 결과 `Badge`, "지금 동기화" 버튼을 둔다.
    - 15초 주기 갱신과 오류 문구 표시는 기존 `SyncStatusPanel` 동작을 그대로 옮긴다.
  - `ProjectListTab({ projects, onChanged, onEdit: (slug: string) => void, onCreate: () => void, onOpenBanner: (slug: string) => void })`
    - 검색 `Input`과 "새 프로젝트" 버튼을 둔다.
    - 표 열: `ProjectIcon` 32px + 이름 + `/slug`, 폴더, 전체 토큰, 공개 `Switch`(기존 PATCH), 관리(보기 / 배너 / 수정 / 삭제)
    - 검색 결과가 없으면 "일치하는 프로젝트가 없습니다."다. 프로젝트가 하나도 없을 때는 기존 문구를 쓰되 "아래에서"를 "프로젝트 편집 탭에서"로 바꾼다.
  - `DeleteProjectDialog({ project: AdminProject | null; onOpenChange; onConfirm })`. 본문은 기존 `window.confirm` 문구 그대로다. 버튼은 "취소"와 "삭제"(destructive)다.
  - `ProjectEditorTab({ projects, folders, editingSlug, onSaved: (slug: string) => void, onCancel })`
    - 기존 `ProjectGroupManager`의 편집기(이름, 슬러그, 공개, 폴더 검색, 다른 프로젝트 폴더 표시, 폴더 표, 선택 수, 저장)를 그대로 옮긴다. `editingSlug`가 바뀌면 폼을 그 프로젝트 값으로 다시 채운다.
    - 맨 위에 `IconField`를 둔다.
    - 저장 순서: 생성 또는 수정 요청 → 대기 중인 이미지 변경 처리(고른 파일이면 `uploadIcon`, 제거를 눌렀으면 `removeIcon`, 저장 결과의 새 슬러그 사용) → `onChanged`
    - 이미지 업로드만 실패하면 프로젝트는 저장된 상태로 두고 오류 문구를 보여준다.
  - `IconField({ name: string; slug: string | null; iconUpdatedAt: string | null; pending: { kind: 'none' } | { kind: 'file'; file: File } | { kind: 'remove' }; onChange: (next) => void; error?: string | null })`
    - 미리보기 64px(고른 파일은 `URL.createObjectURL`, 아니면 `ProjectIcon`), "이미지 선택"(`accept="image/png,image/jpeg,image/webp"`), "제거" 버튼을 둔다.
    - 고를 때 형식과 크기(`MAX_ICON_BYTES`)를 클라이언트에서 먼저 검사하고 위 오류 문구를 쓴다.
    - object URL은 정리 시 `revokeObjectURL`한다.
  - `BannerBuilder`: props와 동작은 그대로 두고 새 패널 스타일만 적용한다.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('탭 값을 읽고 모르는 값은 프로젝트 탭으로 돌린다', () => {
  expect(parseAdminTab('edit')).toBe('edit');
  expect(parseAdminTab('banner')).toBe('banner');
  expect(parseAdminTab('x')).toBe('projects');
  expect(parseAdminTab(undefined)).toBe('projects');
  expect(parseAdminTab(['edit'])).toBe('projects');
});
it('프로젝트를 이름, 슬러그, 폴더 라벨로 찾는다', ...); // 'APP' → 이름 App 매치, 'old' → 폴더 라벨 'token-stats-old' 매치, '' → 전체
it('동기화 상태 줄은 Hub 미설정을 알려준다', ...);  // SyncStatusBar initial {configured:false,...} → 'HUB_URL 미설정', 버튼 disabled
```

`SyncStatus` 픽스처는 `src/server/sync/hubWorker.ts`의 타입을 보고 맞춘다.

- [ ] **Step 2: 실패 확인 → Step 3: 구현**

목업 `admin.html`을 따른다. 지운 두 파일을 import하는 곳이 없는지 확인한다.

- [ ] **Step 4: 통과 확인**

`npx vitest run && npm run lint && npm run build`

- [ ] **Step 5: 커밋**

`git commit -m "화면 개선: 관리자를 동기화 상태 줄과 탭 구성으로 바꾸고 대표 이미지 필드 추가"`

---

### Task 12: 최종 검증, 브라우저 확인, PR 갱신

**Files:**
- Modify: 확인 중 발견한 문제의 수정만

- [ ] **Step 1: 전체 검증**

`npm test && npm run lint && npm run build`. 모두 통과해야 하고, 루트에 `AGENTS.md`가 없어야 한다(`ls AGENTS.md`가 실패).

- [ ] **Step 2: 개발 서버로 데이터 준비**

`npm run dev`를 background로 실행한다(3000 포트). 브라우저는 `http://192.168.0.8:3000`으로 연다. 로컬 DB(`data/`)에 데이터가 없으면 관리자에서 동기화하거나 테스트 데이터를 넣는다. 공개 프로젝트를 하나 이상 두고, 그중 하나에는 대표 이미지를 올린다.

- [ ] **Step 3: 화면 확인과 스크린샷**

폭 1440px과 390px에서 아래를 확인하고 스크린샷을 남긴다.
- 홈
  - 카드 2열(모바일 1열), 대표 이미지와 대체 타일, 작은 잔디
  - 기간 전환 링크
- 상세
  - 진입 연출이 한 번만 재생됨
  - 2D/3D 전환
  - 날짜 클릭과 키보드(Tab, Enter)로 하루 상세가 바뀜
  - 날짜를 빠르게 연달아 누르면 마지막 날짜가 남음(리뷰 집중 5)
  - 기간을 바꾸면 수치가 이어서 바뀌고 차트는 교차 전환됨
  - 누적 차트 툴팁
  - 사용량 0인 프로젝트의 빈 상태
- 관리자
  - 탭 이동과 `?tab=` 유지(새로고침)
  - 공개 스위치
  - 삭제 대화상자에서 취소
  - 이미지 업로드, 교체, 제거
  - 512KB가 넘는 파일과 SVG 거부 문구
- 동작 줄이기
  - 브라우저에서 `prefers-reduced-motion`을 흉내 내거나 확인용 eval로 애니메이션이 꺼지는지 본다.

- [ ] **Step 4: 문제 수정과 재검증**

고친 것이 있으면 Step 1을 다시 하고 `화면 개선: …` 형식으로 커밋한다.

- [ ] **Step 5: push와 PR 갱신**

`git push origin HEAD:shadcn-ui-refresh`

`gh pr edit 1 --title "Tokscale 스타일로 UI 전면 개편" --body-file <본문>`. 본문은 한국어로 쓰고 다음을 담는다.
- 바뀐 화면 요약(홈, 상세, 관리자)
- 새 API 3개와 새 테이블
- 애니메이션과 동작 줄이기 대응
- PR #1 기존 내용(shadcn 기본 컴포넌트) 포함 여부
- 검증 결과
- 스크린샷 위치

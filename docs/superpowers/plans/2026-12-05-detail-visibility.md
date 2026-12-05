# 공개 세부 페이지 표시 항목 설정 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 관리자가 프로젝트마다 공개 세부 페이지에 보여줄 데이터 종류를 고르고, 꺼진 데이터는 관리자가 아닌 사람이 받는 응답에서 키 자체가 빠지게 한다.

**Architecture:** `project_groups.detail_visibility` JSON 칸에 7개 항목의 켜짐/꺼짐을 저장하고 `src/shared/detailVisibility.ts`에서 정규화한다(`banner_config`과 같은 방식). 가리는 일은 `getProjectDetail`과 `getDayDetail`(저장소 계층)에서만 한다. 공유 타입의 가릴 수 있는 필드를 선택 필드로 바꾸고, 세부 페이지 컴포넌트는 값이 없으면 그 부분을 그리지 않는다.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, better-sqlite3, Vitest (`renderToStaticMarkup`으로 컴포넌트 테스트), Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-12-05-detail-visibility-design.md`

## Global Constraints

- 적용 대상은 `/p/[slug]` 서버 렌더링, `GET /api/projects/[slug]`, `GET /api/projects/[slug]/days/[date]`뿐이다. 홈 카드(`/`)와 배너(`/embed/[slug]`)의 출력은 바뀌면 안 된다(`ProjectSummary`와 `buildSummary`는 그대로 둔다).
- 관리자 세션(`includeAdminFields: true`)은 설정과 관계없이 모든 키를 받는다.
- 항목 키와 한글 이름은 다음과 같다: `cost` 비용, `activeTime` 활동 시간, `models` 모델, `clients` 클라이언트, `tokenComponents` 토큰 구성, `daily` 일별 활동, `sessions` 세션 목록.
- 기본값은 모두 `true`다. 알 수 없는 키와 boolean이 아닌 값은 무시하고, 빠진 키는 `true`다. 배포만으로 기존 동작이 바뀌면 안 된다.
- 공개 응답의 세션에는 `sessionId`, `deviceId`, `folderLabel` 키가 항상 없다. 상세의 `folders`도 없다.
- "빠진다"는 빈 값이나 `null`이 아니라 **키가 없다**는 뜻이다(`JSON.stringify` 결과에 키 이름이 나오지 않는다).
- 화면 문구는 한국어, 코드 주석도 기존처럼 한국어로 쓴다.
- 작업 트리에 `node_modules`가 없다. 처음에 `npm ci`를 실행한다.

## Review Focus

1. **기존 DB 파일**: 칸이 없는 예전 `project_groups` 테이블로 서버를 띄우면 칸이 추가되고 기존 프로젝트는 모두 켜짐으로 읽혀야 한다 → Task 1 `migrates an existing project_groups table` 테스트.
2. **목록에서 공개 스위치만 바꾸기**: `ProjectListTab`은 `{ isPublic }`만 PATCH한다. 이때 항목 설정이 초기화되면 안 된다 → Task 1 `keeps visibility when patch omits it` 테스트.
3. **이상한 입력**: `detailVisibility`로 `null`, 배열, `{ cost: 'no' }`, 모르는 키가 오면 무시하고 나머지는 유지해야 한다 → Task 1 정규화 테스트.
4. **세션은 켜고 세션 안 필드는 모두 끔**: 클라이언트, 모델, 비용, 활동 시간이 꺼져도 표는 마지막 사용, 메시지, 토큰 열로 그려지고, `sessionId`가 없어도 행이 겹치지 않아야 한다 → Task 2 `SessionTable` 테스트.
5. **일별 활동을 끈 공개 페이지**: `daily`가 없으면 `/p/[slug]`가 `latestActiveDate(detail.daily)`나 `getDayDetail`을 부르다 깨지면 안 된다 → Task 2 `ProjectDetailView` 최소 데이터 렌더 테스트와 Task 3 페이지 수정.

---

### Task 1: 설정 저장과 정규화

**Files:**
- Create: `src/shared/detailVisibility.ts`
- Modify: `src/server/db/client.ts` (SCHEMA의 `project_groups`, `createDb` 마이그레이션)
- Modify: `src/shared/types.ts` (`ProjectGroupInfo`)
- Modify: `src/server/projects/repository.ts` (`GroupRow`, `toGroupInfo`, `ProjectGroupInput`, `ProjectGroupPatch`, `createProjectGroup`, `updateProjectGroup`)
- Modify: `src/server/http/handlers.ts` (`handleAdminCreateProject`, `handleAdminUpdateProject`)
- Modify: `tests/components/admin.test.ts` (테스트용 `project()`에 `detailVisibility` 추가, 타입 맞추기용)
- Test: `tests/shared/detailVisibility.test.ts`, `tests/server/detail-visibility.test.ts` (새 파일)

**Interfaces:**
- Produces (`src/shared/detailVisibility.ts`):
  - `export const DETAIL_SECTIONS = ['cost', 'activeTime', 'models', 'clients', 'tokenComponents', 'daily', 'sessions'] as const;`
  - `export type DetailSection = (typeof DETAIL_SECTIONS)[number];`
  - `export const DETAIL_SECTION_LABELS: Record<DetailSection, string>` (Global Constraints의 한글 이름)
  - `export type DetailVisibility = Record<DetailSection, boolean>;`
  - `export const DEFAULT_DETAIL_VISIBILITY: DetailVisibility` (모두 `true`)
  - `export function normalizeDetailVisibility(input: unknown, base: DetailVisibility = DEFAULT_DETAIL_VISIBILITY): DetailVisibility`
- Produces (`src/shared/types.ts`): `ProjectGroupInfo.detailVisibility: DetailVisibility` (항상 정규화된 전체 값)
- Produces (`repository.ts`): `ProjectGroupInput.detailVisibility?: unknown`, `ProjectGroupPatch.detailVisibility?: unknown`. 수정할 때는 `normalizeDetailVisibility(patch.detailVisibility, 현재 값)`으로 현재 값 위에 합친다. `undefined`면 현재 값을 그대로 둔다.
- Produces (handlers): 생성·수정 본문의 `body.detailVisibility`를 그대로 저장소에 넘긴다.

- [ ] **Step 1: 의존성 설치**

Run: `npm ci`
Expected: 설치 완료. 이어서 `npx vitest run`을 실행하면 기존 테스트가 모두 통과한다.

- [ ] **Step 2: 정규화 테스트 작성** (`tests/shared/detailVisibility.test.ts`)

```ts
it('빈 입력과 잘못된 입력은 모두 켜짐이다', () => {
  for (const input of [undefined, null, '{}', [], 42]) {
    expect(normalizeDetailVisibility(input)).toEqual(DEFAULT_DETAIL_VISIBILITY);
  }
  expect(Object.values(DEFAULT_DETAIL_VISIBILITY).every(Boolean)).toBe(true);
  expect(Object.keys(DEFAULT_DETAIL_VISIBILITY)).toEqual([...DETAIL_SECTIONS]);
});

it('boolean 값만 받고 모르는 키는 버린다', () => {
  const result = normalizeDetailVisibility({ cost: false, models: 'no', unknown: false, sessions: false });
  expect(result).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, cost: false, sessions: false });
  expect(result).not.toHaveProperty('unknown');
});

it('base 위에 합친다', () => {
  const base = { ...DEFAULT_DETAIL_VISIBILITY, cost: false };
  expect(normalizeDetailVisibility({ daily: false }, base)).toEqual({ ...base, daily: false });
});
```

- [ ] **Step 3: 저장 테스트 작성** (`tests/server/detail-visibility.test.ts`의 `describe('공개 항목 설정 저장')`)

```ts
it('새 프로젝트는 모두 켜짐이고, 만들 때 준 값을 저장한다', () => {
  const db = createDb(':memory:');
  expect(createProjectGroup(db, { name: 'A', folders: ['a'] }).detailVisibility).toEqual(DEFAULT_DETAIL_VISIBILITY);
  const b = createProjectGroup(db, { name: 'B', folders: ['b'], detailVisibility: { cost: false } });
  expect(getProjectGroup(db, 'b')!.detailVisibility).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, cost: false });
});

it('keeps visibility when patch omits it', () => {
  // cost:false로 만든 뒤 updateProjectGroup(db, slug, { isPublic: true }) → cost는 여전히 false
});

it('수정 값은 현재 값 위에 합친다', () => {
  // cost:false로 만든 뒤 { detailVisibility: { daily: false } }로 수정 → cost:false, daily:false, 나머지 true
});

it('migrates an existing project_groups table', () => {
  // 임시 파일 경로(os.tmpdir 아래 mkdtemp)에 better-sqlite3로 detail_visibility 칸 없는 예전 스키마의
  // project_groups 테이블을 만들고 행 하나를 넣는다. createDb(그 경로) → getProjectGroup의
  // detailVisibility가 DEFAULT_DETAIL_VISIBILITY. createDb를 한 번 더 불러도 오류가 없다.
});
```

`handlers.test.ts`에 추가:

```ts
it('관리자 생성·수정 API가 공개 항목 설정을 저장한다', async () => {
  // POST /api/admin/projects 본문에 detailVisibility: { cost: false } → 응답 project.detailVisibility.cost === false
  // PATCH 본문 { isPublic: true }만 보내면 cost는 그대로 false
});
```

- [ ] **Step 4: 실행해서 실패 확인**

Run: `npx vitest run tests/shared/detailVisibility.test.ts tests/server/detail-visibility.test.ts tests/server/handlers.test.ts`
Expected: FAIL (모듈 `@/shared/detailVisibility` 없음, `detailVisibility` 속성 없음)

- [ ] **Step 5: 구현**

- `detailVisibility.ts`: `bannerConfig.ts`의 `normalizeBannerConfig` 안의 `show` 처리와 같은 방식으로 만든다.
- SCHEMA의 `project_groups`에 `detail_visibility TEXT NOT NULL DEFAULT '{}'`를 추가한다. `createDb`는 `db.exec(SCHEMA)` 다음에 `PRAGMA table_info(project_groups)`로 칸이 있는지 확인하고, 없으면 `ALTER TABLE project_groups ADD COLUMN detail_visibility TEXT NOT NULL DEFAULT '{}'`를 실행한다.
- `toGroupInfo`는 `normalizeDetailVisibility(parseJson(row.detail_visibility, {}))`로 읽는다. 생성과 수정은 정규화한 전체 값을 `JSON.stringify`해서 저장한다.

- [ ] **Step 6: 실행해서 통과 확인**

Run: `npx vitest run && npm run lint`
Expected: 모두 PASS, `tsc` 오류 없음

- [ ] **Step 7: Commit**

```bash
git add src/shared/detailVisibility.ts src/server/db/client.ts src/shared/types.ts src/server/projects/repository.ts src/server/http/handlers.ts tests/
git commit -m "feat: 프로젝트별 공개 항목 설정 저장"
```

---

### Task 2: 가릴 수 있는 필드를 선택 필드로 바꾸고 화면이 없는 값을 그리지 않게 하기

이 작업에서는 서버가 아직 모든 값을 채워 보낸다. 타입과 화면만 바꾼다.

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/components/project/ProjectHero.tsx`, `ProjectDetailView.tsx`, `DayBreakdownPanel.tsx`, `SessionTable.tsx`
- Test: `tests/components/project-detail.test.ts`

**Interfaces:**
- Consumes: 없음
- Produces (`src/shared/types.ts`), 이 형태를 Task 3이 채운다:
  - `DailyPoint.costUsd?: number`
  - `PeriodTotals.costUsd?: number`
  - `SessionSummary`: `deviceId?`, `sessionId?`, `folderLabel?`, `client?`, `costUsd?`, `models?`, `activeTimeMs?: number | null`. `totalTokens`, `messageCount`, `startedAt`, `lastUsedAt`는 필수로 둔다.
  - `DayDetail`: `costUsd?`, `unpricedTokens?`, `messageCount?`, `tokenComponents?`, `models?`, `clients?`, `sessions?`
  - `type HideableSummaryKey = 'costUsd' | 'unpricedTokens' | 'activeTimeMs' | 'models' | 'clients' | 'daily'`
  - `interface ProjectDetail extends Omit<ProjectSummary, HideableSummaryKey>`에 위 6개를 선택 필드로 다시 선언한다(`activeTimeMs?: number | null`). 또 `tokenComponents?`, `recentSessions?`, `trend?`, `modelTrend?`, `folders?`를 둔다. `ProjectSummary`는 바꾸지 않는다.
- 화면 규칙: 값이 `undefined`면 그리지 않는다. `activeTimeMs === null`은 지금처럼 "—"로 보여준다.

- [ ] **Step 1: 실패하는 컴포넌트 테스트 작성** (`tests/components/project-detail.test.ts`)

```ts
it('머리말은 없는 값의 칸을 그리지 않고 남은 칸 수로 열을 정한다', () => {
  const { costUsd, unpricedTokens, activeTimeMs, ...rest } = detailWith({}); // 파일의 기존 fixture 함수
  const html = render(ProjectHero, { detail: rest, todayKey: TODAY, currency: 'USD', intro: false });
  expect(html).not.toContain('비용');
  expect(html).not.toContain('활성 시간');
  expect(html).toContain('활동일');
  expect(html).toContain('lg:grid-cols-2');
});

it('하루 상세는 없는 값의 칸, 순위, 세션 표를 그리지 않는다', () => {
  const minimal: DayDetail = { date: day.date, tokens: day.tokens };
  const html = render(DayBreakdownPanel, { day: minimal, date: day.date, loading: false, currency: 'USD', isAdmin: false, error: null, onRetry: () => {} });
  expect(html).toContain('총 토큰');
  for (const text of ['비용', '메시지', '추론', 'claude-opus-4', '이 날에 기록된 세션이 없습니다']) expect(html).not.toContain(text);
});

it('세션 표는 첫 세션에 없는 필드의 열을 빼고, sessionId 없이도 행을 모두 그린다', () => {
  const bare = { totalTokens: 10, messageCount: 1, startedAt: null, lastUsedAt: '2026-12-01T02:00:00.000Z' };
  const html = render(SessionTable, { sessions: [bare, { ...bare, totalTokens: 20 }], currency: 'USD', isAdmin: false, emptyText: '' });
  for (const text of ['클라이언트', '모델', '활성 시간', '비용']) expect(html).not.toContain(text);
  expect(html).toContain('메시지');
  expect(html.match(/<tr/g)).toHaveLength(3); // 머리글 1 + 행 2
});

it('상세 화면은 총 토큰만 있는 공개 데이터로도 그려진다', () => {
  const minimal: ProjectDetail = { slug: 'app', name: 'App', isPublic: true, iconUpdatedAt: null, period: 'allTime', tokens: 1234, updatedAt: null, periodTotals: { today: { tokens: 0 }, month: { tokens: 0 }, last30: { tokens: 0 }, allTime: { tokens: 1234 } } };
  const html = render(ProjectDetailView, { initial: minimal, initialDay: null, initialDate: TODAY, todayKey: TODAY, isAdmin: false });
  expect(html).toContain('1.2K'); // formatTokens(1234) 결과에 맞춘다
  for (const text of ['화폐', '토큰 구성', '최근 세션', '클라이언트']) expect(html).not.toContain(text);
});
```

- [ ] **Step 2: 실행해서 실패 확인**

Run: `npx vitest run tests/components/project-detail.test.ts`
Expected: FAIL (타입 오류 또는 '비용' 등이 그려짐)

- [ ] **Step 3: 타입 변경 후 컴포넌트 수정**

- `ProjectHero`: 비용 칸은 `costUsd !== undefined`일 때, 활동일 칸은 `daily`가 있을 때, 활성 시간 칸은 `activeTimeMs !== undefined`일 때만 그린다. `lg:grid-cols-N`은 Tailwind가 소스에서 찾을 수 있도록 `{1: 'lg:grid-cols-1', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4'}`처럼 리터럴 문자열을 담은 표에서 고른다.
- `ProjectDetailView`:
  - 화폐 선택은 `detail.costUsd !== undefined`일 때만 보인다.
  - `ActivityPanel`과 `DayBreakdownPanel`은 `detail.daily`가 있을 때만 그린다.
  - `ModelTrendPanel`은 `modelTrend`, 토큰 구성 패널은 `tokenComponents`, 모델·클라이언트 순위는 각각 `models`·`clients`, 최근 세션은 `recentSessions`가 있을 때만 그린다.
  - 순위 패널이 하나만 남으면 두 열 격자를 쓰지 않는다.
- `DayBreakdownPanel`:
  - 각 칸, 토큰 종류, 순위, 세션 표를 값이 있을 때만 그린다.
  - 기록 없음 판정은 `shown.tokens === 0 && (shown.sessions?.length ?? 0) === 0`이다.
- `SessionTable`:
  - 클라이언트·모델·활성 시간·비용 열은 `sessions[0]`에 그 키가 있을 때만 보인다(`!== undefined`).
  - 폴더 열은 지금처럼 `isAdmin`일 때만 보인다.
  - 행 key는 `sessionId`가 있으면 기존 조합을 쓰고, 없으면 목록 순서를 쓴다.

- [ ] **Step 4: 실행해서 통과 확인**

Run: `npx vitest run && npm run lint`
Expected: 모두 PASS, `tsc` 오류 없음 (홈 카드와 배너 테스트도 그대로 통과)

- [ ] **Step 5: Commit**

```bash
git add src/shared/types.ts src/components/project tests/components/project-detail.test.ts
git commit -m "feat: 세부 페이지가 공개되지 않은 데이터를 그리지 않게 함"
```

---

### Task 3: 공개 응답에서 꺼진 데이터 빼기

**Files:**
- Modify: `src/server/projects/repository.ts` (`getProjectDetail`, `getDayDetail`, `hideAdminFields`를 대체)
- Modify: `src/server/http/handlers.ts` (`handleGetProjectDayApi`)
- Modify: `src/app/p/[slug]/page.tsx`
- Test: `tests/server/detail-visibility.test.ts`, `tests/server/handlers.test.ts`

**Interfaces:**
- Consumes: Task 1 `group.detailVisibility`, `DetailVisibility`. Task 2의 선택 필드 타입.
- Produces:
  - `getProjectDetail`과 `getDayDetail`의 시그니처는 바뀌지 않는다. `includeAdminFields`가 거짓이면 `group.detailVisibility`에 따라 키를 뺀다.
  - 공개 요청이고 `daily`가 꺼져 있으면 `getDayDetail`은 `RepositoryError('hidden', '일별 활동이 공개되지 않은 프로젝트입니다')`를 던진다. `RepositoryError`의 `code` 유니언에 `'hidden'`을 추가한다.
  - `handleGetProjectDayApi`는 이 경우 날짜 검사보다 먼저 `403 { error: 'hidden' }`을 돌려준다.

항목별로 빼는 키 (스펙 표 그대로):

| 꺼진 항목 | 상세에서 빼는 키 | 하루 상세에서 빼는 키 | 세션 안에서 빼는 키 |
|---|---|---|---|
| `cost` | `costUsd`, `unpricedTokens`, `periodTotals[*].costUsd`, `daily[*].costUsd`, `trend[*].costUsd` | `costUsd`, `unpricedTokens` | `costUsd` |
| `activeTime` | `activeTimeMs` | — | `activeTimeMs` |
| `models` | `models`, `modelTrend` | `models` | `models` |
| `clients` | `clients` | `clients` | `client` |
| `tokenComponents` | `tokenComponents` | `tokenComponents` | — |
| `daily` | `daily`, `trend`, `modelTrend` | (요청 자체 거절) | — |
| `sessions` | `recentSessions` | `sessions`, `messageCount` | — |
| (항상, 공개) | `folders` | — | `sessionId`, `deviceId`, `folderLabel` |

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/server/detail-visibility.test.ts`의 `describe('공개 응답에서 빼기')`)

`day-and-trend.test.ts`의 `insertDaily`/`insertSession` 방식으로 오늘 날짜에 일별 행과 세션 행(비용, 활동 시간, 모델, 클라이언트, 토큰 구성 값 포함)을 넣는다. 그다음 공개 프로젝트 `app`을 기준으로 아래를 확인한다.

```ts
const HIDDEN_KEYS: Record<DetailSection, string[]> = {
  cost: ['costUsd', 'unpricedTokens'],
  activeTime: ['activeTimeMs'],
  models: ['models', 'modelTrend'],
  clients: ['clients', 'client'],
  tokenComponents: ['tokenComponents'],
  daily: ['daily', 'trend', 'modelTrend'],
  sessions: ['recentSessions']
};
const hasKey = (json: string, key: string) => json.includes(`"${key}":`);

it.each(DETAIL_SECTIONS)('%s를 끄면 공개 상세 JSON에 관련 키가 없다', (section) => {
  updateProjectGroup(db, 'app', { detailVisibility: { [section]: false } });
  const json = JSON.stringify(getProjectDetail(db, 'app', 'allTime', { todayKey: TODAY, now }));
  for (const key of HIDDEN_KEYS[section]) expect(hasKey(json, key)).toBe(false);
  expect(hasKey(json, 'tokens')).toBe(true);
});

it.each(DETAIL_SECTIONS.filter((s) => s !== 'daily'))('%s를 끄면 공개 하루 상세 JSON에 관련 키가 없다', (section) => {
  // 같은 방식으로 getDayDetail(db, 'app', TODAY, { todayKey: TODAY }) 확인.
  // sessions는 'sessions'와 'messageCount', 그 밖의 항목은 위 표의 하루 상세·세션 열 키를 hasKey로 확인한다.
});

it('모두 켜져 있어도 공개 세션에는 sessionId, deviceId, folderLabel이 없고 상세에는 folders가 없다', () => {
  // 상세와 하루 상세 JSON 모두 hasKey(json, 'sessionId' | 'deviceId' | 'folderLabel' | 'folders')가 false다.
  // costUsd, models, recentSessions 등 나머지 키는 있다.
});

it('관리자 응답은 설정과 관계없이 모든 키를 가진다', () => {
  // 모든 항목을 끈 뒤 includeAdminFields: true로 상세와 하루 상세를 받는다.
  // costUsd, activeTimeMs, models, clients, tokenComponents, daily, trend, modelTrend, recentSessions,
  // folders, 세션의 sessionId·deviceId·folderLabel이 모두 있다. getDayDetail도 오류 없이 돌아온다.
});

it('모델 추이는 모델과 일별 활동이 모두 켜져 있어야 나간다', () => {
  // { models: true, daily: false } → modelTrend 없음. { models: false, daily: true } → 없음. 둘 다 true → 있음
});

it('일별 활동이 꺼지면 공개 하루 상세는 hidden 오류다', () => {
  updateProjectGroup(db, 'app', { detailVisibility: { daily: false } });
  expect(() => getDayDetail(db, 'app', TODAY, { todayKey: TODAY })).toThrow(expect.objectContaining({ code: 'hidden' }));
});
```

`handlers.test.ts`에 추가:

```ts
it('일별 활동이 꺼진 공개 프로젝트의 하루 상세는 403 hidden, 관리자는 200이다', async () => {
  updateProjectGroup(db, 'app', { isPublic: true, detailVisibility: { daily: false } });
  const anon = dayRequest('app', todayKeyFor());
  expect(anon.status).toBe(403);
  expect((await anon.json()).error).toBe('hidden');
  expect(dayRequest('app', 'abc').status).toBe(403);
  expect(dayRequest('app', todayKeyFor(), { cookie: adminCookie() }).status).toBe(200);
});

it('비용이 꺼진 공개 상세 API 응답에는 costUsd가 없다', async () => {
  updateProjectGroup(db, 'app', { isPublic: true, detailVisibility: { cost: false } });
  const text = await handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app')).text();
  expect(text).not.toContain('costUsd');
});
```

기존 테스트 `하루 상세 응답에 날짜와 합계가 들어 있다`는 그대로 통과해야 한다(기본값이 모두 켜짐).

- [ ] **Step 2: 실행해서 실패 확인**

Run: `npx vitest run tests/server/detail-visibility.test.ts tests/server/handlers.test.ts`
Expected: FAIL (키가 남아 있음, `hidden` 오류 없음)

- [ ] **Step 3: 구현**

- `repository.ts`의 `hideAdminFields`를 `publicSession(session, visibility): SessionSummary`로 바꾼다. 이 함수는 위 표의 세션 열에 따라 새 객체를 만든다.
- 상세와 하루 상세도 `includeAdminFields`가 거짓이면 같은 표를 따라 결과 객체에서 키를 뺀다. `delete`나 구조 분해 어느 쪽이든 괜찮다. 다만 꺼진 항목의 `modelTrend`, `tokenComponents`, `recentSessions` 계산은 건너뛴다.
- 가리는 규칙은 이 파일의 한 곳(작은 함수 몇 개)에 모은다.
- 공개 하루 상세에서 `daily`가 꺼져 있으면 `isValidDayKey` 검사보다 먼저 `hidden`을 던진다.
- `handlers.ts`의 `ERROR_STATUS`에 `hidden: 403`을 더한다. `errorResponse`가 이 표를 쓴다.
- `page.tsx`: 공개 요청이고 `detail.daily`가 없으면 `getDayDetail`을 부르지 않는다. 이때 `initialDay = null`, `initialDate = todayKey`로 둔다.

- [ ] **Step 4: 실행해서 통과 확인**

Run: `npx vitest run && npm run lint && npm run build`
Expected: 모두 PASS, 빌드 성공

- [ ] **Step 5: Commit**

```bash
git add src/server src/app/p tests/server
git commit -m "feat: 공개되지 않은 데이터를 세부 응답에서 제외"
```

---

### Task 4: 관리자 편집 화면의 항목별 스위치

**Files:**
- Create: `src/components/admin/DetailVisibilityFields.tsx`
- Modify: `src/components/admin/editorForm.ts`, `src/components/admin/ProjectEditorTab.tsx`
- Test: `tests/components/admin.test.ts`

**Interfaces:**
- Consumes: Task 1 `DETAIL_SECTIONS`, `DETAIL_SECTION_LABELS`, `DetailVisibility`, `DEFAULT_DETAIL_VISIBILITY`, `AdminProject.detailVisibility`
- Produces:
  - `EditorForm.detailVisibility: DetailVisibility`. `formFor`는 프로젝트 값을 쓰고, 새 프로젝트면 `DEFAULT_DETAIL_VISIBILITY`를 쓴다.
  - `sameForm`은 7개 값을 모두 비교한다.
  - `resyncEditorForm`은 항목마다 따로 처리한다. 사용자가 건드리지 않은 항목(baseline과 같은 값)만 latest로 맞춘다.
  - `export function DetailVisibilityFields(props: { value: DetailVisibility; disabled: boolean; onChange: (next: DetailVisibility) => void }): JSX.Element`
  - 저장 본문: `JSON.stringify({ name, slug, isPublic, folders, detailVisibility })`

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/components/admin.test.ts`)

```ts
it('편집 폼은 공개 항목 설정을 채우고, 항목마다 건드리지 않은 값만 최신으로 맞춘다', () => {
  expect(formFor(null).detailVisibility).toEqual(DEFAULT_DETAIL_VISIBILITY);
  const baseline = formFor({ ...project('App', 'app', ['app']), detailVisibility: { ...DEFAULT_DETAIL_VISIBILITY, cost: false } });
  expect(baseline.detailVisibility.cost).toBe(false);
  const form = { ...baseline, detailVisibility: { ...baseline.detailVisibility, models: false } };
  const latest = { ...baseline, detailVisibility: { ...baseline.detailVisibility, cost: true, models: true, daily: false } };
  expect(resyncEditorForm(form, baseline, latest).detailVisibility).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, models: false, daily: false });
  expect(sameForm(baseline, form)).toBe(false);
});

it('공개 항목 스위치는 7개 항목을 이름과 함께 보여주고, 공개가 꺼져 있으면 비활성이다', () => {
  const value = { ...DEFAULT_DETAIL_VISIBILITY, cost: false };
  const html = renderToStaticMarkup(createElement(DetailVisibilityFields, { value, disabled: true, onChange: () => {} }));
  for (const label of Object.values(DETAIL_SECTION_LABELS)) expect(html).toContain(label);
  expect(html.match(/role="switch"/g)).toHaveLength(7);
  expect(html.match(/aria-checked="false"/g)).toHaveLength(1);
  expect(html.match(/disabled=""/g)?.length).toBeGreaterThanOrEqual(7);
});
```

- [ ] **Step 2: 실행해서 실패 확인**

Run: `npx vitest run tests/components/admin.test.ts`
Expected: FAIL

- [ ] **Step 3: 구현**

- `DetailVisibilityFields`는 기존 `Switch`(`@/components/ui/switch`)와 `<label>`로 항목마다 스위치를 하나씩 그린다.
- 위에 "공개 항목" 제목을 두고, 그 아래에 "끈 항목은 공개 세부 페이지 응답에서 제외됩니다. 관리자는 모두 볼 수 있습니다."라는 짧은 안내를 둔다.
- `ProjectEditorTab`에서는 이름·슬러그·공개 스위치 줄 바로 아래에 `disabled={!isPublic}`으로 넣는다.

- [ ] **Step 4: 실행해서 통과 확인**

Run: `npx vitest run && npm run lint`
Expected: 모두 PASS

- [ ] **Step 5: 브라우저에서 확인**

Run: `npm run dev` (백그라운드)를 실행하고 아래를 확인한다.
- `/admin`에서 프로젝트를 고쳐 비용과 세션 목록을 끄고 저장한다.
- 로그아웃한 창에서 `/p/<slug>`를 열면 비용 칸, 화폐 선택, 최근 세션이 없다.
- `curl -s localhost:3000/api/projects/<slug> | grep -c costUsd`의 결과가 `0`이다.
- 관리자 창에서는 모든 항목이 보인다.

- [ ] **Step 6: Commit**

```bash
git add src/components/admin tests/components/admin.test.ts
git commit -m "feat: 관리자 편집 화면에 공개 항목 스위치 추가"
```

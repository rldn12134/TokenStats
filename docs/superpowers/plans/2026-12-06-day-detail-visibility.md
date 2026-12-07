# 하루 상세 공개 설정 분리 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 잔디와 하루 상세를 따로 공개하고, 하루 상세 안의 토큰 종류·모델·클라이언트·세션을 각각 위쪽 설정보다 더 숨기는 쪽으로만 끌 수 있게 한다.

**Architecture:** `DetailVisibility`에 하루 상세용 키 5개를 더하고, 하루 상세에 실제로 적용할 값을 계산하는 순수 함수 `dayVisibility(v)` 하나를 서버와 미리보기가 같이 쓴다. 서버의 `getDayDetail`은 그 값으로 기존 가리기 경로를 그대로 탄다. 공개 상세 응답에는 하루 상세가 꺼졌다는 신호 `dayDetail: false`를 담아 공개 화면이 하루 상세를 그리지 않게 한다.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, better-sqlite3, Vitest + `renderToStaticMarkup`.

**Spec:** `docs/superpowers/specs/2026-12-06-day-detail-visibility-design.md`

## Global Constraints

- 하루 상세 항목은 위쪽 설정보다 **더 숨기는 쪽으로만** 동작한다: 위쪽 패널이 꺼지면 하루 상세의 같은 부분도 공개되지 않는다. 토큰 종류·모델·클라이언트·세션 넷 모두 같다.
- 새 키 기본값은 모두 `true`. DB 마이그레이션 없음(JSON에 없는 키는 기본값).
- 잔디 자체(칸 색, 2D/3D, 월·요일, 범례, 칸 안내)는 그대로다. `daily`만 따른다.
- 미리보기 판정은 서버와 같은 함수에서 나와야 한다(미리보기가 공개 페이지와 어긋나면 실패).
- 컨텍스트가 없는 공개 페이지 마크업은 `dayDetail: false`가 없는 한 지금과 같다(`tests/components/project-detail.test.ts` 그대로 통과).
- 화면 문구 한국어, 주석 한국어로 필요한 곳만, 컴포넌트는 `data-slot`.
- 검증: `npm run lint`, `npm test`, `npm run build`.

## Review Focus

1. **기존 프로젝트의 저장된 JSON에 새 키가 없을 때** — 하루 상세가 지금처럼 모두 보여야 한다. → Task 1 `저장된 설정에 새 키가 없으면 하루 상세는 지금처럼 모두 공개다`.
2. **위쪽 패널을 끄고 하루 상세 키는 켜 둔 경우** — 하루 상세에서도 빠져야 한다(누수 방지). → Task 1 `위쪽 항목이 꺼지면 하루 상세 키가 켜져 있어도 하루 상세에서 빠진다`.
3. **하루 상세만 끈 공개 페이지에서 잔디를 누를 때** — 아무 일도 없고 하루 상세 요청도 보내지 않는다. → Task 2 `하루 상세가 꺼진 공개 상세는 하루 상세 패널과 안내 문구 없이 잔디만 그린다`.
4. **관리자로 로그인한 채 공개 페이지를 볼 때** — `dayDetail: false` 신호가 없어 모든 것을 본다. → Task 1 `관리자 응답에는 dayDetail 신호가 없다`.
5. **하루 상세 안 세션 표의 클라이언트·모델 칸** — `dayClients`/`dayModels`가 꺼지면 세션 표의 해당 칸도 빠진다(서버 `publicSession`과 미리보기 둘 다). → Task 1 `HIDDEN_DAY_KEYS` 표, Task 3 `하루 상세 안 세션 표는 하루 상세 클라이언트가 꺼지면 클라이언트 칸을 숨김 표시한다`.

---

### Task 1: 설정 키와 서버 규칙

**Files:**
- Modify: `src/shared/detailVisibility.ts`
- Modify: `src/shared/types.ts` (`ProjectDetail`)
- Modify: `src/server/projects/repository.ts` (`publicDetail` ~L741, `getDayDetail` ~L847)
- Modify: `src/app/p/[slug]/page.tsx:57-59`, `src/app/admin/p/[slug]/visibility/page.tsx:21-23`
- Test: `tests/shared/detailVisibility.test.ts`, `tests/server/detail-visibility.test.ts`

**Interfaces:**
- Produces (`src/shared/detailVisibility.ts`):
  - `DETAIL_SECTIONS`를 12개로: 기존 7개 뒤에 `'dayDetail', 'dayTokenComponents', 'dayModels', 'dayClients', 'daySessions'`. `DetailSection`, `DetailVisibility`, `DEFAULT_DETAIL_VISIBILITY`(새 키 모두 true), `DETAIL_SECTION_LABELS`가 따라 넓어진다. 라벨: `dayDetail: '하루 상세'`, `dayTokenComponents: '하루 상세 · 토큰 종류'`, `dayModels: '하루 상세 · 모델'`, `dayClients: '하루 상세 · 클라이언트'`, `daySessions: '하루 상세 · 세션'`.
  - `export type DaySubSection = 'dayTokenComponents' | 'dayModels' | 'dayClients' | 'daySessions'`
  - `export const DAY_SECTION_PARENT: Record<DaySubSection, DetailSection> = { dayTokenComponents: 'tokenComponents', dayModels: 'models', dayClients: 'clients', daySessions: 'sessions' }`
  - `export function dayVisibility(v: DetailVisibility): DetailVisibility` — 복사본에서 `daily = daily && dayDetail`, `tokenComponents = tokenComponents && dayTokenComponents`, `models = models && dayModels`, `clients = clients && dayClients`, `sessions = sessions && daySessions`. 나머지(cost, activeTime, 하루 상세 키 자신)는 그대로. 하루 상세에 실제로 적용할 값이다.
- Produces (`src/shared/types.ts`): `ProjectDetail.dayDetail?: false` — 공개 응답에서 `daily`는 공개인데 하루 상세가 꺼졌을 때만 담는다.
- Produces (repository):
  - `getDayDetail`: 공개 요청이면 `visibility = dayVisibility(group.detailVisibility)`로 바꿔 쓴다(관리자는 지금처럼 `DEFAULT_DETAIL_VISIBILITY`). 그 뒤 기존 코드(`!visibility.daily`면 `hidden`, `tokenComponents`/`sessions` 계산 여부, `publicDay`)가 그대로 동작한다.
  - `publicDetail`: `visibility.daily && !visibility.dayDetail`이면 `copy.dayDetail = false`.
- 서버 페이지 두 곳: `const initialDay = daily && detail.dayDetail !== false ? getDayDetail(...) : null`.

- [ ] **Step 1: 실패하는 테스트 작성**
  - `tests/shared/detailVisibility.test.ts`: 기본값 12키 모두 true(기존 키 순서 단언은 새 `DETAIL_SECTIONS`로 그대로 통과), `normalizeDetailVisibility({ dayModels: false })`가 그 키만 false, `dayVisibility` 표:
    ```ts
    const v = { ...DEFAULT_DETAIL_VISIBILITY, models: false, daySessions: false, dayDetail: false };
    expect(dayVisibility(v)).toMatchObject({ models: false, sessions: false, daily: false, clients: true, tokenComponents: true, cost: true });
    expect(dayVisibility(DEFAULT_DETAIL_VISIBILITY)).toEqual(DEFAULT_DETAIL_VISIBILITY);
    ```
  - `tests/server/detail-visibility.test.ts`:
    - `HIDDEN_KEYS`에 새 키 다섯 개를 `[]`로 추가(상세 응답에서는 지우는 키가 없음). `HIDDEN_DAY_KEYS` 타입을 `Exclude<DetailSection, 'daily' | 'dayDetail'>`로 바꾸고 `dayTokenComponents: ['tokenComponents'], dayModels: ['models'], dayClients: ['clients', 'client'], daySessions: ['sessions', 'messageCount']`를 더한다. 하루 상세 `it.each`의 필터에서 `'dayDetail'`도 뺀다.
    - 기존 `'하루 상세는 daily만 켜면 날짜와 토큰만 남는다'`는 `{ ...ALL_OFF, daily: true, dayDetail: true }`로 바꾼다. `'모두 끄면 …'` 테스트는 `dayDetail` 키가 없다는 것까지 그대로 통과해야 한다(daily가 꺼져 신호 없음).
    - 새 테스트:
      - `저장된 설정에 새 키가 없으면 하루 상세는 지금처럼 모두 공개다` — `db.prepare("UPDATE project_groups SET detail_visibility = ?").run(JSON.stringify({ cost: true, activeTime: true, models: true, clients: true, tokenComponents: true, daily: true, sessions: true }))` 뒤 `day()`에 `tokenComponents`, `models`, `clients`, `sessions`, `messageCount`가 있고 `detail()`에 `dayDetail` 키가 없다.
      - `하루 상세를 끄면 잔디는 남고 하루 상세는 hidden이다` — `{ dayDetail: false }` → `detail().daily` 있음, `detail().dayDetail === false`, `day()`는 `expect.objectContaining({ code: 'hidden' })`로 던진다.
      - `위쪽 항목이 꺼지면 하루 상세 키가 켜져 있어도 하루 상세에서 빠진다` — `{ models: false, dayModels: true }` → `day()` JSON에 `"models":` 없음.
      - `관리자 응답에는 dayDetail 신호가 없다` — `{ dayDetail: false }`에서 `detail(true)`에 `dayDetail` 키 없음, `day(true)`는 던지지 않고 `sessions`를 가진다.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/shared/detailVisibility.test.ts tests/server/detail-visibility.test.ts` → FAIL.
- [ ] **Step 3: 구현** — 위 Interfaces대로. `normalizeDetailVisibility`는 `DETAIL_SECTIONS`를 쓰므로 새 키를 자동으로 받는다.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS, `npm run lint` PASS(`Record<DetailSection, …>`를 쓰는 다른 곳이 있으면 타입 오류로 드러난다 — 채워 넣는다).
- [ ] **Step 5: 커밋** — `git commit -m "feat(visibility): 하루 상세 공개 항목과 서버 규칙"`

---

### Task 2: 공개 화면 — 하루 상세가 꺼지면 잔디만

**Files:**
- Modify: `src/components/project/ActivityPanel.tsx:17-50`
- Modify: `src/components/project/ProjectDetailView.tsx:185-207`
- Test: `tests/components/project-detail.test.ts`

**Interfaces:**
- Consumes: `ProjectDetail.dayDetail?: false` (Task 1).
- Produces: `ActivityPanel`의 `onSelectDate`를 선택 prop `onSelectDate?: (date: string) => void`로 바꾼다. 없으면 `ContributionGraph`에 `selectedDate={null}`, `onSelectDate={undefined}`를 넘기고 "날짜를 누르면 아래에 그날 상세가 열립니다" 안내를 그리지 않는다(범례는 그대로, 오른쪽 정렬 유지).
- `ProjectDetailView`: `const dayDetailShown = detail.dayDetail !== false`. 꺼져 있으면 `DayBreakdownPanel`을 그리지 않고 `ActivityPanel`에 `onSelectDate`를 넘기지 않는다. 하루 상세 요청 effect는 날짜를 고를 수 없으니 자연히 돌지 않는다.

- [ ] **Step 1: 실패하는 테스트 작성** — `하루 상세가 꺼진 공개 상세는 하루 상세 패널과 안내 문구 없이 잔디만 그린다`: 기존 테스트의 상세 fixture에 `dayDetail: false`를 더해 `ProjectDetailView`(`initialDay: null`)를 렌더 → `'선택한 날'`과 `'날짜를 누르면'`이 없고, 잔디(`aria-label="일별 토큰 사용량"`)와 범례 `'적음'`은 있다. 같은 fixture에서 `dayDetail`을 빼면 `'날짜를 누르면'`이 있다.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/project-detail.test.ts` → FAIL.
- [ ] **Step 3: 구현** — 위 Interfaces대로.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS(기존 테스트 모두 포함), `npm run lint` PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(detail): 하루 상세가 꺼지면 잔디만 보여주기"`

---

### Task 3: 공개 설정 미리보기 — 하루 상세 토글

**Files:**
- Modify: `src/components/project/visibilityEditor.tsx`
- Modify: `src/components/project/ProjectDetailView.tsx:185-207`
- Modify: `src/components/project/DayBreakdownPanel.tsx:50-135`
- Test: `tests/components/visibility-editor.test.ts`

**Interfaces:**
- Consumes: `dayVisibility`, `DaySubSection`, `DAY_SECTION_PARENT`, `DETAIL_SECTION_LABELS` (Task 1). `VisibilityEditorContext`의 `onToggle(section: DetailSection)`은 새 키도 그대로 받는다(저장은 `{ detailVisibility: { [key]: value } }`로 이미 동작).
- Produces (`visibilityEditor.tsx`):
  - `DayVisibilityScope({ children })` — 컨텍스트가 없으면 `<>{children}</>`. 있으면 `VisibilityEditorContext.Provider`로 `{ visibility: dayVisibility(editor.visibility), onToggle: editor.onToggle, raw: editor.visibility }`를 내려 하루 상세 안의 기존 `Concealed`(세션 표 칸, 메시지 수 등)가 하루 상세 실효값을 쓰게 한다. 이를 위해 `VisibilityEditorValue`에 선택 필드 `raw?: DetailVisibility`(저장된 원래 값)를 더한다.
  - `DayVisibilityItem({ section: DaySubSection, children })` — 컨텍스트가 없으면 `<>{children}</>`. 있으면 블록 위에 작은 줄(`data-slot="day-visibility-item"`): 왼쪽 라벨(`DETAIL_SECTION_LABELS[section]`에서 "하루 상세 · " 뒤 부분), 오른쪽 작은 눈 토글 `<button aria-pressed={raw[section]} disabled={!raw[parent]}>`. 부모가 꺼져 있으면 버튼 대신(또는 비활성 버튼 옆에) `"<부모 라벨> 패널이 꺼져 있어 숨겨짐"`(부모 라벨은 `DETAIL_SECTION_LABELS[parent]`, 예 `세션 목록 패널이 꺼져 있어 숨겨짐`)을 보인다. 내용은 실효값(`parent && section`)이 꺼지면 기존 `Concealed block`과 같은 흐림·빗금 덮개로 덮는다. 토글 크기는 `VisibilitySection` 버튼보다 작게(h-6, text-xs).
- `ProjectDetailView`: 지금의 `VisibilitySection sections={['daily']}` 하나를 둘로 나눈다 — 활동 패널은 `sections={['daily']} toggle="daily"`, 하루 상세는 `sections={['daily','dayDetail']} toggle="dayDetail"`이고 그 안을 `DayVisibilityScope`로 감싼다(공개 화면 분기는 Task 2 그대로).
- `DayBreakdownPanel`: 토큰 종류·모델·클라이언트·세션 블록의 `Concealed … block`을 각각 `DayVisibilityItem section="dayTokenComponents" | "dayModels" | "dayClients" | "daySessions"`로 바꾼다. 메시지 수 칸의 인라인 `Concealed section="sessions"`는 그대로 둔다(스코프 덕분에 `sessions && daySessions`를 따른다).

- [ ] **Step 1: 실패하는 테스트 작성** (기존 `inEditor` 도우미 사용)
  - `컨텍스트가 없으면 하루 상세 래퍼는 아무것도 더하지 않는다` — `DayVisibilityScope`, `DayVisibilityItem` 모두 `renderToStaticMarkup(<p>내용</p>)`와 같다.
  - `하루 상세 항목은 위쪽 패널이 꺼지면 토글이 비활성이고 이유를 보여준다` — `inEditor({ sessions: false }, <DayVisibilityItem section="daySessions">목록</DayVisibilityItem>)`에 `disabled`, `세션 목록 패널이 꺼져 있어 숨겨짐`, `data-slot="hidden-value-overlay"`. 토큰 종류(`tokenComponents` → `토큰 구성 패널이 꺼져 있어 숨겨짐`), 모델, 클라이언트도 `it.each`로 같은 단언.
  - `하루 상세 항목만 끄면 그 부분만 덮이고 토글은 누를 수 있다` — `inEditor({ dayModels: false }, …section="dayModels")`에 덮개 있음, `aria-pressed="false"`, `disabled` 없음, 이유 문구 없음.
  - `하루 상세 안 세션 표는 하루 상세 클라이언트가 꺼지면 클라이언트 칸을 숨김 표시한다` — `inEditor({ dayClients: false }, <DayVisibilityScope><SessionTable … isAdmin={false} /></DayVisibilityScope>)`에 `data-slot="hidden-value"`가 있고, 스코프 없이 같은 설정으로 렌더하면 없다.
  - `미리보기는 활동과 하루 상세를 두 섹션으로 나눈다` — `VisibilitySettings`(기존 테스트처럼 `withRouter`) 마크업에 `일별 활동`과 `하루 상세` 섹션 이름이 각각 있다.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/visibility-editor.test.ts` → FAIL.
- [ ] **Step 3: 구현** — 위 Interfaces대로.
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` PASS, `npm run build` PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 공개 설정 미리보기에서 하루 상세 항목 따로 켜고 끄기"`

---

### Task 4: 브라우저 확인

- [ ] 실제 DB 사본(`DATABASE_PATH`를 사본으로)으로 `next dev`를 띄우고 관리자 공개 설정에서 확인한다:
  1. 하루 상세 끔 → 미리보기 하루 상세만 덮이고 잔디는 그대로. 로그아웃 창의 `/p/<slug>`에서 잔디 색·2D/3D·칸 안내는 그대로이고, 날짜를 눌러도 상세가 열리지 않으며 안내 문구가 없다.
  2. 하루 상세 · 세션만 끔 → 하루 상세 세션 블록과 메시지 수만 숨김, 아래쪽 최근 세션 패널은 그대로. 공개 페이지에서도 같다.
  3. 아래쪽 모델(또는 클라이언트·토큰 구성·세션 목록) 패널 끔 → 하루 상세의 해당 토글이 비활성 + 이유 문구, 다시 켜면 이전 하루 상세 값이 살아난다.
  4. 새로 고침 후에도 설정 유지.
- [ ] 문제가 있으면 해당 Task 파일에서 고치고 `fix(...)` 커밋.

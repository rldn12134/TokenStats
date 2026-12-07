# 관리자 페이지 UI 개편 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/admin`을 홈과 같은 카드 목록 + 가벼운 생성 팝업 + 프로젝트별 수정 대시보드(`/admin/p/[slug]/…`)로 바꾸고, 폴더 공유·옮기기·홈 목록 숨기기를 지원한다.

**Architecture:** 서버는 `project_group_folders`를 다대다로 바꾸고(`migrate()`로 보존), 생성·수정 API에 `moveFrom`/`listed`를 더한다. 화면은 App Router 중첩 레이아웃(`src/app/admin/layout.tsx` → `src/app/admin/p/[slug]/layout.tsx`)으로 나누고, 고정 영역은 view-transition 이름으로 고정한다. 공개 설정 미리보기는 실제 `ProjectDetailView`를 컨텍스트 기반 "편집 모드"로 재사용한다.

**Tech Stack:** Next.js 16 App Router, React 19 `<ViewTransition>`, Tailwind v4(`src/app/globals.css` `@theme`), Radix(shadcn 스타일 `src/components/ui/`), better-sqlite3, Vitest + `renderToStaticMarkup`.

**Spec:** `docs/superpowers/specs/2026-12-06-admin-redesign-design.md` — 실행자는 이 계획과 함께 반드시 읽는다.

## Global Constraints

- 애니메이션 라이브러리를 추가하지 않는다. React `<ViewTransition>`과 CSS 키프레임만 쓴다.
- 시간·곡선: 사라짐 150ms, 나타남 250ms, `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- `prefers-reduced-motion: reduce`면 모든 효과가 즉시 바뀐다. 애니메이션 끝(`animationend`)에 기대는 코드는 동작 줄이기에서 즉시 처리하는 분기가 있어야 한다.
- 다크 전용. 색은 `globals.css`의 기존 토큰만 쓴다(`primary`, `primary-soft`, `primary-bright`, `panel`, `panel-2`, `border`, `line-strong`, `muted-foreground`, `faint`, `destructive` 등).
- 새 컴포넌트는 모두 `data-slot`을 단다.
- view-transition 이름은 한 화면에 한 번만 쓴다(`src/shared/transitionNames.ts`).
- 화면 문구는 한국어. 주석은 주변 코드처럼 한국어로, 필요한 곳에만.
- 기존 DB를 그대로 쓰는 배포가 있으므로 스키마 변경은 `migrate()`에서 데이터를 보존하며 옮긴다.
- 검증 명령: `npm run lint`(tsc --noEmit), `npm test`(vitest run), `npm run build`.
- `next/navigation`의 `useRouter`는 App Router가 없으면 `invariant expected app router to be mounted`를 던진다. `useRouter`를 쓰는 컴포넌트를 정적 마크업으로 테스트할 때는 Task 4에서 만드는 `tests/helpers/router.ts`의 `withRouter(element)`로 감싼다.

## Review Focus

1. **옛 DB 마이그레이션 두 번 실행** — 이미 옮긴 DB로 `createDb`를 다시 열어도 오류 없이 그대로여야 한다. → Task 1 테스트 `마이그레이션은 여러 번 실행해도 안전하다`.
2. **옮기기로 원래 프로젝트가 비는 경우** — 화면이 막아도 서버가 409 `would_empty`로 전체를 거절하고 아무것도 바뀌지 않아야 한다. → Task 2 테스트 `옮겨서 폴더가 0개가 되면 전체를 거절한다`.
3. **동작 줄이기에서 칩·대화상자가 사라지지 않고 남는 경우** — `animationend`가 오지 않아도 칩이 빠지고 대화상자가 닫혀야 한다. → Task 5 테스트 `동작 줄이기에서는 빠진 칩을 바로 지운다`, Task 6은 Radix Presence(애니메이션 이름 `none`이면 즉시 언마운트)에 맡기고 브라우저 확인 단계에서 점검.
4. **공개 미리보기가 실제 공개 페이지와 어긋나는 경우** — 컨텍스트가 없을 때 공개 페이지 마크업이 그대로여야 하고, 숨김 범위가 `publicDetail`/`publicDay`와 같아야 한다. → Task 9 테스트 `컨텍스트가 없으면 감싸기는 아무것도 더하지 않는다`, `세션 표는 비용이 꺼지면 비용 칸을 숨김 표시한다`.
5. **slug를 바꿔 저장한 뒤 옛 주소에 남는 경우** — 저장 후 `/admin/p/[새 slug]`로 옮겨지고 머리글도 새 이름을 보여야 한다. → Task 8 테스트 `generalPatch는 바뀐 칸만 보낸다` + 브라우저 확인 단계.

---

## File Structure

| 파일 | 책임 |
|---|---|
| `src/server/db/client.ts` (수정) | 다대다 폴더 테이블, `listed` 칸, 마이그레이션 |
| `src/server/projects/repository.ts` (수정) | 폴더 공유, `moveFrom`, `would_empty`, `listed`, 폴더별 소속 프로젝트, 관리자 카드 데이터 |
| `src/server/http/handlers.ts` (수정) | 요청 본문에서 `moveFrom`/`listed` 읽기, 오류 코드 |
| `src/shared/types.ts` (수정) | `FolderMove`, `FolderProject`, `DiscoveredFolder.projects`, `ProjectGroupInfo.listed`, `AdminProjectCardData` |
| `src/app/page.tsx` (수정) | 홈은 공개 + listed만 |
| `src/components/home/ProjectCard.tsx` (수정) | `href`, `badges` 선택 props |
| `src/app/admin/layout.tsx` (새) | 로그인 확인, 관리자 공통 머리 |
| `src/app/admin/page.tsx` (수정) | 카드 목록 |
| `src/components/admin/AdminChrome.tsx` (새) | "관리자" 제목 · 로그아웃 · 동기화 바 (고정 영역) |
| `src/components/admin/AdminProjectsView.tsx` (새) | 검색 · 카드 그리드 · 생성 팝업 열기 |
| `src/components/admin/AdminProjectCard.tsx` (새) | 관리자 카드(배지 · 링크) |
| `src/components/admin/adminProjects.ts` (새, `adminTabs.ts` 대체) | `filterAdminCards` |
| `src/components/admin/folderPicker.ts` (새) | 폴더 선택기 순수 로직 |
| `src/components/admin/FolderPicker.tsx` (새) | 폴더 선택기 UI, `FolderTotal` |
| `src/components/admin/CreateProjectDialog.tsx` (새) | 생성 팝업 + `CreateProjectForm` |
| `src/components/admin/projectErrors.ts` (새) | API 오류 코드 → 입력 칸 |
| `src/components/ui/dialog.tsx` (수정) | 열림/닫힘 애니메이션 |
| `src/app/admin/p/[slug]/layout.tsx` (새) | 프로젝트 수정 공통 레이아웃 |
| `src/components/admin/edit/editSections.ts` (새) | 메뉴 항목, 현재 위치, 전환 방향 |
| `src/components/admin/edit/ProjectEditShell.tsx` (새) | 프로젝트 머리글 + 메뉴 + 내용 칸 |
| `src/components/admin/edit/ProjectEditNav.tsx` (새) | 왼쪽 메뉴 + 미끄러지는 하이라이트 |
| `src/components/admin/edit/EditSectionTransition.tsx` (새) | 메뉴 이동 방향 전환 |
| `src/app/admin/p/[slug]/page.tsx` (새) | 기본 정보 |
| `src/components/admin/edit/GeneralSettings.tsx` (새) | 기본 정보 화면 |
| `src/components/admin/edit/generalForm.ts` (새) | 기본 정보 폼 순수 로직 |
| `src/components/admin/edit/SaveBar.tsx` (새) | 하단 저장 막대 |
| `src/components/admin/DeleteProjectDialog.tsx` (수정) | 이름 입력 확인 |
| `src/app/admin/p/[slug]/visibility/page.tsx` (새) | 공개 설정 |
| `src/components/project/visibilityEditor.tsx` (새) | 편집 컨텍스트, `VisibilitySection`, `Concealed` |
| `src/components/admin/edit/VisibilitySettings.tsx` (새) | 공개 설정 화면 |
| `ProjectDetailView.tsx`, `ProjectHero.tsx`, `DayBreakdownPanel.tsx`, `SessionTable.tsx` (수정) | 감싸기 추가, 머리말 이어짐 이름 끄기 |
| `src/app/admin/p/[slug]/banner/page.tsx` (새) | 배너 |
| `src/components/admin/BannerBuilder.tsx` (수정) | 한 프로젝트 고정 |
| `src/components/admin/edit/BannerSection.tsx` (새) | 저장 후 새로 고침 연결 |
| `src/app/globals.css` (수정) | 고정 영역, 메뉴 전환, 대화상자, 칩, 빗금 |
| 삭제 | `AdminDashboard.tsx`, `ProjectListTab.tsx`, `ProjectEditorTab.tsx`, `adminTabs.ts`, `editorForm.ts`, `DetailVisibilityFields.tsx` |

---

### Task 1: DB — 폴더 다대다 + `listed` 칸 마이그레이션

**Files:**
- Modify: `src/server/db/client.ts:7-23` (SCHEMA), `:102-112` (`migrate`)
- Test: `tests/server/migrate.test.ts` (새)

**Interfaces:**
- Produces: `project_groups.listed INTEGER NOT NULL DEFAULT 1`; `project_group_folders (folder_key TEXT NOT NULL, group_id INTEGER NOT NULL REFERENCES project_groups(id) ON DELETE CASCADE, PRIMARY KEY (folder_key, group_id))` + 인덱스 `idx_group_folders_group(group_id)`, `idx_group_folders_folder(folder_key)`.

- [ ] **Step 1: 실패하는 테스트 작성** — `tests/server/migrate.test.ts`. 임시 파일(`fs.mkdtempSync(path.join(os.tmpdir(), 'tokenstats-'))`)에 `better-sqlite3`로 **옛 스키마**를 직접 만든다: 옛 `project_groups`(`listed` 없음, `detail_visibility` 있음)와 `project_group_folders (folder_key TEXT PRIMARY KEY, group_id …)`, 그룹 2개 `a`(id 1), `b`(id 2), 연결 `('x',1)`, `('y',2)`. 닫은 뒤 `createDb(file)`로 연다.

```ts
it('옛 단일 연결 DB를 옮겨도 연결이 모두 남는다', () => {
  const db = createDb(file);
  expect(db.prepare('SELECT folder_key, group_id FROM project_group_folders ORDER BY folder_key').all())
    .toEqual([{ folder_key: 'x', group_id: 1 }, { folder_key: 'y', group_id: 2 }]);
  expect(db.prepare('SELECT listed FROM project_groups ORDER BY id').all()).toEqual([{ listed: 1 }, { listed: 1 }]);
});
it('옮긴 뒤에는 한 폴더를 여러 프로젝트에 넣을 수 있다', () => {
  const db = createDb(file);
  db.prepare('INSERT INTO project_group_folders (folder_key, group_id) VALUES (?, ?)').run('x', 2);
  expect(db.prepare("SELECT COUNT(*) AS n FROM project_group_folders WHERE folder_key = 'x'").get()).toEqual({ n: 2 });
});
it('마이그레이션은 여러 번 실행해도 안전하다', () => {
  createDb(file).close();
  const db = createDb(file);
  expect(db.prepare('SELECT COUNT(*) AS n FROM project_group_folders').get()).toEqual({ n: 2 });
});
it('프로젝트를 지우면 연결도 지워진다', () => {
  const db = createDb(file);
  db.prepare('DELETE FROM project_groups WHERE id = 1').run();
  expect(db.prepare('SELECT folder_key FROM project_group_folders').all()).toEqual([{ folder_key: 'y' }]);
});
```

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/server/migrate.test.ts` → FAIL(`no such column: listed`, UNIQUE 제약 위반).
- [ ] **Step 3: 구현** — SCHEMA를 새 형태로 바꾸고 `migrate(db)`에 두 단계를 더한다.
  - `listed`: 기존 `detail_visibility`와 같은 방식(`PRAGMA table_info` 확인 → `ALTER TABLE … ADD COLUMN listed INTEGER NOT NULL DEFAULT 1`, `duplicate column name`만 넘김). 공통 도우미 `addColumnIfMissing(db, table, column, ddl)`로 두 칸을 같이 처리한다.
  - 폴더 테이블: `PRAGMA table_info(project_group_folders)`에서 `pk > 0`인 칸이 `folder_key` 하나뿐이면 트랜잭션 안에서 `project_group_folders_new` 생성 → `INSERT … SELECT` → `DROP` → `ALTER TABLE … RENAME` → 두 인덱스를 `CREATE INDEX IF NOT EXISTS`로 만든다. SCHEMA의 `idx_group_folders_folder` 생성문은 옛 테이블에서도 성공하므로 그대로 둬도 된다.
- [ ] **Step 4: 통과 확인** — `npx vitest run tests/server/migrate.test.ts` → PASS. `npm test` 전체도 PASS(아직 저장소 코드는 그대로라 기존 테스트가 깨지지 않아야 한다).
- [ ] **Step 5: 커밋** — `git commit -m "feat(db): 폴더 연결을 다대다로 바꾸고 listed 칸 추가"`

---

### Task 2: 저장소·API — 폴더 공유, 옮기기, 홈 목록 숨기기

**Files:**
- Modify: `src/shared/types.ts:144-165`
- Modify: `src/server/projects/repository.ts` (`RepositoryError` L28-46, `GroupRow` L55-65, `toGroupInfo` L192, `listProjectGroups` L213, `ProjectGroupInput`/`Patch` L239/L312, `assertFoldersFree` L253-269 삭제, `createProjectGroup` L291, `updateProjectGroup` L321, `listDiscoveredFolders` L367-414)
- Modify: `src/server/http/handlers.ts:42-49, 215-253`
- Modify: `src/app/page.tsx` (홈 목록 호출)
- Test: `tests/server/ingest-and-repository.test.ts`, `tests/server/handlers.test.ts`

**Interfaces:**
- Produces (`src/shared/types.ts`):
  - `export interface FolderMove { folder: string; from: string /* slug */ }`
  - `export interface FolderProject { slug: string; name: string }`
  - `DiscoveredFolder`: `groupSlug` 삭제, `projects: FolderProject[]`(이름순, NOCASE) 추가
  - `ProjectGroupInfo.listed: boolean`
- Produces (repository):
  - `RepositoryError` 코드: `'folder_conflict'` 삭제, `'would_empty'` 추가. `details: { project: string; folders: string[] }[]`
  - `listProjectGroups(db, options: { publicOnly?: boolean; listedOnly?: boolean } = {})`
  - `ProjectGroupInput.moveFrom?: FolderMove[]`; `ProjectGroupPatch.listed?: boolean; moveFrom?: FolderMove[]`
  - 생성 시 `isPublic`이 없으면 비공개(지금과 같음), `listed`는 DB 기본값 1.
- Produces (handlers): `ERROR_STATUS.would_empty = 409`; 본문 `moveFrom`은 `parseMoves(value: unknown): FolderMove[] | undefined`로 읽는다(배열이 아니면 `undefined`, `folder`/`from`이 문자열이 아닌 항목은 버림). `PATCH`는 `listed`가 boolean일 때만 반영.

- [ ] **Step 1: 실패하는 테스트 작성** — `ingest-and-repository.test.ts`의 `'다른 프로젝트에 속한 폴더는 거부한다'`(L198-202)를 아래로 바꾸고, L162 `groupSlug` 단언을 `expect(main?.projects).toEqual([])`로 바꾼다.

```ts
it('한 폴더를 여러 프로젝트에 넣을 수 있고 각각 전부 집계한다', () => {
  createProjectGroup(db, { name: 'A', folders: ['tokenstats'] });
  createProjectGroup(db, { name: 'B', folders: ['TokenStats', 'other'] });
  expect(getProjectSummary(db, 'a', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!.tokens).toBe(9500);
  expect(listDiscoveredFolders(db, TODAY).find((f) => f.key === 'tokenstats')?.projects)
    .toEqual([{ slug: 'a', name: 'A' }, { slug: 'b', name: 'B' }]);
  expect(() => createProjectGroup(db, { name: 'A', folders: ['other'] })).toThrow(/이미 사용 중/);
});
it('moveFrom으로 다른 프로젝트에서 폴더를 옮긴다', () => {
  createProjectGroup(db, { name: 'A', folders: ['tokenstats', 'other'] });
  createProjectGroup(db, { name: 'B', folders: ['token-stats-old'], moveFrom: [{ folder: 'TokenStats', from: 'a' }] });
  // moveFrom은 최종 folders에 든 폴더만 받아들인다. 위 호출은 tokenstats가 folders에 없으므로 무시된다.
  expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other', 'tokenstats']);
  updateProjectGroup(db, 'b', { folders: ['token-stats-old', 'tokenstats'], moveFrom: [{ folder: 'tokenstats', from: 'a' }] });
  expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other']);
  expect(getProjectGroup(db, 'b')!.folders.map((f) => f.key)).toEqual(['token-stats-old', 'tokenstats']);
});
it('이미 가진 폴더도 moveFrom으로 다른 프로젝트에서 뺄 수 있다', () => {
  createProjectGroup(db, { name: 'A', folders: ['tokenstats', 'other'] });
  createProjectGroup(db, { name: 'B', folders: ['tokenstats'] });
  updateProjectGroup(db, 'b', { folders: ['tokenstats'], moveFrom: [{ folder: 'tokenstats', from: 'a' }] });
  expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other']);
});
it('옮겨서 폴더가 0개가 되면 전체를 거절한다', () => {
  createProjectGroup(db, { name: 'A', folders: ['tokenstats'] });
  expect(() =>
    createProjectGroup(db, { name: 'B', folders: ['tokenstats'], moveFrom: [{ folder: 'tokenstats', from: 'a' }] })
  ).toThrow(expect.objectContaining({ code: 'would_empty', details: [{ project: 'a', folders: ['tokenstats'] }] }));
  expect(getProjectGroup(db, 'b')).toBeNull();
  expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['tokenstats']);
});
it('listed는 기본으로 켜져 있고 홈 목록은 공개이면서 listed인 것만 고른다', () => {
  createProjectGroup(db, { name: 'A', folders: ['tokenstats'], isPublic: true });
  createProjectGroup(db, { name: 'B', folders: ['other'], isPublic: true });
  createProjectGroup(db, { name: 'C', folders: ['token-stats-old'] });
  expect(getProjectGroup(db, 'a')!.listed).toBe(true);
  updateProjectGroup(db, 'b', { listed: false });
  expect(listProjectGroups(db, { publicOnly: true, listedOnly: true }).map((g) => g.slug)).toEqual(['a']);
  updateProjectGroup(db, 'b', { isPublic: false });
  expect(getProjectGroup(db, 'b')!.listed).toBe(false); // 비공개로 바꿔도 listed 값은 그대로
});
```

`handlers.test.ts`(기존 패턴을 따른다): `PATCH`에 `{ listed: false }`를 보내면 응답 `project.listed === false`; `would_empty` 상황의 `POST`가 409와 `error: 'would_empty'`; `moveFrom`에 잘못된 항목(`[{ folder: 1 }]`, `'x'`)을 보내도 500이 아니라 정상 처리.

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/server` → 새 테스트 FAIL.
- [ ] **Step 3: 구현**
  - `GroupRow.listed: number`, `toGroupInfo`에 `listed: row.listed === 1`.
  - `listProjectGroups`: 조건을 배열로 모아 `WHERE … AND …`. `src/app/page.tsx`는 `{ publicOnly: true, listedOnly: true }`로 부른다.
  - `assertFoldersFree`와 `folder_conflict`를 지운다(`handlers.ts` ERROR_STATUS 포함).
  - `applyMoves(db: Db, targetGroupId: number, folders: string[], moves: FolderMove[] | undefined): void` — 키를 `canonicalProjectKey`로 맞추고, 최종 `folders`에 없는 폴더·대상 자신·없는 slug·그 폴더를 갖지 않은 프로젝트는 무시한다. 남은 이동을 원래 프로젝트별로 묶어, 옮긴 뒤 0개가 되는 프로젝트가 하나라도 있으면 `RepositoryError('would_empty', '"<slug>" 프로젝트의 폴더가 모두 빠지게 되어 옮길 수 없습니다', details)`를 던진다(여러 개면 모두 details에). 통과하면 해당 행을 지운다.
  - `createProjectGroup`: INSERT 뒤 같은 트랜잭션에서 `setFolders` → `applyMoves`. `updateProjectGroup`: `folders`가 있을 때 `setFolders` → `applyMoves`; `folders` 없이 `moveFrom`만 오면 현재 폴더 목록을 최종 목록으로 써서 `applyMoves`. `listed`는 UPDATE 문에 더한다.
  - `listDiscoveredFolders`: 본 쿼리에서 `project_group_folders`/`project_groups` JOIN과 `group_slug`를 빼고, 별도 쿼리 `SELECT f.folder_key, g.slug, g.name FROM project_group_folders f JOIN project_groups g ON g.id = f.group_id ORDER BY g.name COLLATE NOCASE`로 `Map<key, FolderProject[]>`를 만들어 붙인다.
  - `handlers.ts`: `parseMoves`, 생성·수정 본문에 `moveFrom`, 수정에 `listed: typeof body.listed === 'boolean' ? body.listed : undefined`.
- [ ] **Step 4: 통과 확인** — `npx vitest run tests/server` → PASS. `npm run lint`는 아직 `ProjectEditorTab.tsx`의 `groupSlug` 때문에 실패할 수 있다. 그 파일은 Task 4에서 지우므로, 이 단계에서는 `ProjectEditorTab.tsx` 세 곳만 `folder.projects[0]?.slug ?? null`로 임시로 맞춰 lint를 통과시킨다.
- [ ] **Step 5: 커밋** — `git commit -m "feat(projects): 폴더 공유·옮기기·홈 목록 숨기기 API"`

---

### Task 3: 관리자 카드 데이터와 카드 컴포넌트

**Files:**
- Modify: `src/shared/types.ts` (`AdminProjectCardData`)
- Modify: `src/server/projects/repository.ts` (`listAdminProjectCards`)
- Modify: `src/components/home/ProjectCard.tsx:22-56`
- Create: `src/components/admin/AdminProjectCard.tsx`, `src/components/admin/adminProjects.ts`
- Test: `tests/server/ingest-and-repository.test.ts`, `tests/components/admin.test.ts`, `tests/components/home.test.ts`(기존 통과 유지)

**Interfaces:**
- Produces:
  - `export type AdminProjectCardData = ProjectCardData & { isPublic: boolean; listed: boolean; folderCount: number; folderLabels: string[] }`
  - `listAdminProjectCards(db: Db, todayKey: string): AdminProjectCardData[]` — 모든 프로젝트(비공개 포함), `toProjectCardData(getProjectSummary(db, slug, 'allTime', { todayKey })!)`에 관리자 필드를 더하고 토큰 많은 순(같으면 이름순).
  - `ProjectCard` 선택 props: `href?: string`(기본 `/p/${slug}`), `badges?: ReactNode`(이름·slug 줄 아래 `mt-1.5 flex flex-wrap gap-1.5`로 렌더). 둘 다 없으면 마크업이 지금과 같다.
  - `AdminProjectCard({ project: AdminProjectCardData; todayKey: string; index: number; intro: boolean })` — `href="/admin/p/<slug>"`, 배지: `비공개`(isPublic 꺼짐), `홈에서 숨김`(isPublic 켜짐 && listed 꺼짐), `폴더 N개`(항상, outline).
  - `filterAdminCards(projects: AdminProjectCardData[], query: string): AdminProjectCardData[]` — 앞뒤 공백 무시, 대소문자 무시, 이름·slug·폴더 라벨 부분 일치. 빈 검색어는 원본 배열 그대로.

- [ ] **Step 1: 실패하는 테스트 작성**
  - 저장소: `listAdminProjectCards`가 비공개 프로젝트를 포함하고 토큰 순으로 정렬하며 `folderCount`/`folderLabels`/`listed`를 채운다.
  - `admin.test.ts`: 기존 `filterAdminProjects` 테스트를 `filterAdminCards`로 옮긴다(같은 기대값). 카드 마크업:

```ts
const html = renderToStaticMarkup(createElement(AdminProjectCard, { project: card({ isPublic: true, listed: false, folderCount: 3 }), todayKey: TODAY, index: 0, intro: false }));
expect(html).toContain('href="/admin/p/app"');
expect(html).toContain('홈에서 숨김');
expect(html).not.toContain('비공개');
expect(html).toContain('폴더 3개');
// 비공개면 '비공개'만, '홈에서 숨김'은 없다
```

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/admin.test.ts tests/server/ingest-and-repository.test.ts` → FAIL.
- [ ] **Step 3: 구현** — 위 Interfaces대로. `adminProjects.ts`에는 `filterAdminCards`만 둔다(`adminTabs.ts`는 Task 4에서 지운다).
- [ ] **Step 4: 통과 확인** — `npm test` → PASS(`home.test.ts` 포함).
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 관리자 프로젝트 카드"`

---

### Task 4: 관리자 공통 레이아웃과 카드 목록 화면 (옛 탭 화면 제거)

**Files:**
- Create: `src/app/admin/layout.tsx`, `src/components/admin/AdminChrome.tsx`, `src/components/admin/AdminProjectsView.tsx`
- Modify: `src/app/admin/page.tsx`, `src/components/admin/BannerBuilder.tsx`(타입 import만), `src/components/admin/DeleteProjectDialog.tsx`(타입만), `src/app/globals.css:247-296`
- Delete: `AdminDashboard.tsx`, `ProjectListTab.tsx`, `ProjectEditorTab.tsx`, `adminTabs.ts`, `editorForm.ts`, `DetailVisibilityFields.tsx` (모두 `src/components/admin/`)
- Create: `tests/helpers/router.ts`
- Test: `tests/components/transitions.test.ts`, `tests/components/admin.test.ts`

**Interfaces:**
- Produces (test helper): `withRouter(element: ReactElement): ReactElement` — `AppRouterContext.Provider`(`next/dist/shared/lib/app-router-context.shared-runtime`)에 `push`/`replace`/`refresh`/`back`/`forward`/`prefetch`가 아무것도 하지 않는 가짜 라우터를 넣어 감싼다.
- Consumes: `listAdminProjectCards`, `AdminProjectCard`, `filterAdminCards`(Task 3), `listDiscoveredFolders`(Task 2), `SyncStatusBar({ initial, onSynced })`.
- Produces:
  - `AdminChrome({ initialSync: SyncStatus; children: ReactNode })` — 머리(`h1 관리자` + `로그아웃` outline 버튼: `POST /api/auth/logout` 후 `router.refresh()`) + `SyncStatusBar onSynced={() => router.refresh()}`를 `<div data-slot="admin-chrome" style={{ viewTransitionName: 'admin-chrome' }}>`로 감싸고, 그 아래 `children`.
  - `src/app/admin/layout.tsx`: 세션이 없으면 지금 `page.tsx`의 로그인 화면(같은 `hint` 문구, `PageTransition` + `div.py-8`)을 그대로 렌더하고 `children`은 렌더하지 않는다. 있으면 `<PageTransition><AdminChrome initialSync={getSyncStatus(db, hubConfigFromEnv())}>{children}</AdminChrome></PageTransition>`. `force-dynamic`.
  - `AdminProjectsView({ projects: AdminProjectCardData[]; folders: DiscoveredFolder[]; todayKey: string })` — 이 Task에서는 `creating` 상태만 두고(팝업은 Task 6), 툴바 `프로젝트 {n}` · 검색 `Input`(`이름·주소·폴더 검색`) · `+ 새 프로젝트` 버튼, 그리드 `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`, 마지막 칸에 점선 카드 버튼(`data-slot="new-project-card"`, `border-dashed`, `+` 아이콘, `새 프로젝트`).
  - `/admin/page.tsx`: `<PageTransition><AdminProjectsView projects={listAdminProjectCards(db, todayKey)} folders={listDiscoveredFolders(db, todayKey)} todayKey={todayKey} /></PageTransition>`. `searchParams.tab`은 읽지 않는다.

- [ ] **Step 1: 테스트 고치기(실패 상태로)**
  - `transitions.test.ts`: `admin-tabs` 두 테스트를 `admin-chrome`으로 바꾼다 — CSS에 `::view-transition-group(admin-chrome) { animation: none;`, `::view-transition-old(admin-chrome) { display: none;`, `::view-transition-new(admin-chrome) { animation: none;`, `:only-child` 두 규칙(150ms fade-out / 250ms 150ms rise-in); `AdminChrome.tsx` 소스가 `viewTransitionName: 'admin-chrome'`를 포함. `'::view-transition-new(.tab-swap)'` 항목은 목록에서 빼고 `expect(css).not.toContain('admin-tabs')`, `not.toContain('tab-swap')`를 더한다.
  - `admin.test.ts`: `parseAdminTab`, `editorForm`, `DetailVisibilityFields` 테스트와 import를 지운다. `AdminProjectsView` 마크업: 프로젝트 2개면 카드 2개(`data-slot="project-card"`)와 `new-project-card` 1개, `프로젝트 2`; 프로젝트 0개면 카드 없이 `new-project-card`와 안내 `Hub에서 동기화된 폴더를 묶어 첫 프로젝트를 만드세요`.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components` → FAIL.
- [ ] **Step 3: 구현**
  - CSS: `admin-tabs` 블록(L272-296)을 `admin-chrome`으로 바꾸고, `.tab-swap` 선택자를 지운다(`.fade-swap`은 남김).
  - 검색: 입력값은 바로 반영하고, 거르는 값은 `startTransition(() => setFilter(value))`로 바꾼 뒤 그리드 `<ul>`을 `<ViewTransition update="fade-swap" default="none">`로 감싸 교차 페이드한다(지금 홈 `ProjectGrid`와 같은 방식). 첫 진입 순차 등장은 `useIntroPhase()`, 검색 후에는 `intro=false`.
  - 검색 결과가 없으면 `‘{query}’와 일치하는 프로젝트가 없습니다`.
  - `BannerBuilder`/`DeleteProjectDialog`의 `AdminProject` 타입을 `ProjectGroupInfo`(`@/shared/types`)로 바꾼다. `BannerBuilder`는 아직 옛 props 그대로다(Task 10).
  - 옛 파일 6개를 지운다.
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 공통 레이아웃과 카드 목록, 옛 탭 화면 제거"`

---

### Task 5: 폴더 선택기

**Files:**
- Create: `src/components/admin/folderPicker.ts`, `src/components/admin/FolderPicker.tsx`
- Modify: `src/app/globals.css` (`@theme`에 칩 애니메이션)
- Test: `tests/components/folder-picker.test.ts` (새)

**Interfaces:**
- Consumes: `DiscoveredFolder`, `FolderMove`, `FolderProject`(Task 2), `AnimatedNumber`, `usePrefersReducedMotion`, `formatTokens`.
- Produces (`folderPicker.ts`, 모두 순수 함수):
  - `export interface FolderPickerValue { selected: string[]; moveFrom: FolderMove[] }`
  - `sectionFolders(folders: DiscoveredFolder[], query: string, editingSlug: string | null): { own: DiscoveredFolder[]; linked: DiscoveredFolder[] }` — `own`: 다른 프로젝트에 연결되지 않았거나 `editingSlug`에 이미 연결된 폴더; `linked`: 나머지. 검색은 라벨·키 대소문자 무시 부분 일치. 각 구역은 `lastActiveDate` 내림차순(null은 맨 뒤) → `allTimeTokens` 내림차순 → `key`.
  - `otherProjects(folder: DiscoveredFolder, editingSlug: string | null): FolderProject[]`
  - `projectFolderCounts(folders: DiscoveredFolder[]): Record<string, number>`
  - `canMoveFrom(value: FolderPickerValue, folder: string, from: string, counts: Record<string, number>): boolean` — `from`의 폴더 수에서 이미 `from`에서 옮기기로 고른 폴더 수(이 폴더 제외)를 뺀 값이 1 이하면 false.
  - `toggleFolder(value, key): FolderPickerValue` — 뺄 때 그 폴더의 `moveFrom`도 지운다.
  - `setMove(value, folder, from, move: boolean): FolderPickerValue`
  - `selectedTotal(folders: DiscoveredFolder[], selected: string[]): number`
  - `relativeDay(date: string | null, todayKey: string): string` — `오늘`, `어제`, `N일 전`(30일 미만), `N개월 전`(365일 미만, 30일 단위 내림), `N년 전`, null이면 `활동 없음`.
- Produces (`FolderPicker.tsx`):
  - `FolderPicker({ folders, value, onChange, editingSlug, todayKey, listClassName? })`
  - `FolderTotal({ tokens: number })` — `합계 <AnimatedNumber> 토큰`.

- [ ] **Step 1: 실패하는 테스트 작성** — 순수 함수 각각(구역 나눔·정렬·검색, `toggleFolder`가 move를 지움, `canMoveFrom`이 유일한 폴더에서 false·두 폴더 중 하나를 이미 옮기면 나머지도 false, `relativeDay` 경계값 0/1/29/30/364/365/null). 마크업:

```ts
// 연결 안 된 'my-app', 'blog'에 연결된 'legacy'(blog의 유일한 폴더), legacy 선택 상태
expect(html).toContain('다른 프로젝트에 연결됨');
expect(html).toMatch(/role="checkbox"[^>]*aria-checked="true"/);
expect(html).toContain('blog의 유일한 폴더라 옮길 수 없습니다');
expect(html).toMatch(/blog에서 옮기기<\/button>|disabled[^>]*>[^<]*blog에서 옮기기/); // 옮기기 버튼 비활성
// 폴더가 하나도 없으면 안내
expect(empty).toContain('아직 동기화된 폴더가 없습니다');
```

칩 나감 처리는 `chipPresence(prevKeys, nextKeys, leaving: string[], reducedMotion: boolean): string[]`(렌더할 키 목록)를 `folderPicker.ts`에 두고 테스트한다: `동작 줄이기에서는 빠진 칩을 바로 지운다` — `chipPresence(['a','b'], ['a'], [], true)`는 `['a']`, `false`면 `['a','b']`.

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/folder-picker.test.ts` → FAIL.
- [ ] **Step 3: 구현** — 스펙 "폴더 선택기" 절의 모양을 따른다. 정해 둔 것:
  - 행은 `<div data-slot="folder-row" data-selected>` 안에 토글 `<button type="button" role="checkbox" aria-checked>`(라벨 두 줄 + 오른쪽 배지)와, 다른 프로젝트가 있으면 옮기기 영역 `<div data-slot="folder-move-options">`를 둔다(버튼 안에 버튼을 넣지 않기 위해).
  - 행: `cursor-pointer rounded-[10px] border border-border transition-[background-color,border-color,scale] duration-150 hover:bg-panel-2 active:scale-[0.99]`, 선택 시 `border-primary/60 bg-primary-soft`. 원형 체크(`size-5 rounded-full border`)의 `Check` 아이콘이 `scale-0 → scale-100`, 배경 `bg-primary`로 채워진다. 포커스 링 `focus-visible:ring-[3px] focus-visible:ring-ring/50`.
  - 아래 줄: `전체 {formatTokens} · 30일 {formatTokens} · {relativeDay}`. 라벨과 키가 다르면 키를 `text-faint`로 덧붙인다.
  - 옮기기 영역은 다른 프로젝트마다 `role="radiogroup" aria-label="<이름> 처리"` 안에 `함께 포함`/`<이름>에서 옮기기` 두 버튼(`aria-checked`). 선택 안 된 행에서는 `grid-rows-[0fr]`+`inert`, 선택되면 `grid-rows-[1fr]`로 높이가 펼쳐진다(`transition-[grid-template-rows] duration-250`).
  - 칩: 검색창 아래, `{label} ✕`(✕는 `aria-label="<label> 빼기"`). 나타날 때 `animate-chip-in`, 빠질 때 `animate-chip-out` 후 `onAnimationEnd`에서 지운다(동작 줄이기면 즉시, `chipPresence`).
  - CSS `@theme`: `--animate-chip-in: chip-in 160ms cubic-bezier(0.2, 0.7, 0.2, 1) both;`, `--animate-chip-out: chip-out 120ms cubic-bezier(0.2, 0.7, 0.2, 1) both;` 키프레임은 `scale: 0.85 ↔ 1`, `opacity: 0 ↔ 1`.
  - 검색 결과 없음: `‘{query}’와 일치하는 폴더가 없습니다`. 폴더 없음: `아직 동기화된 폴더가 없습니다. 위의 ‘지금 동기화’로 Hub에서 폴더를 불러오세요.`
  - 첫 폴더 선택 시 이름 채우기는 부모가 한다(`onChange`만 부른다).
- [ ] **Step 4: 통과 확인** — `npm run lint && npx vitest run tests/components/folder-picker.test.ts` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 폴더 선택기"`

---

### Task 6: 새 프로젝트 팝업

**Files:**
- Create: `src/components/admin/CreateProjectDialog.tsx`, `src/components/admin/projectErrors.ts`
- Modify: `src/components/ui/dialog.tsx:23-28`, `src/app/globals.css`(`@theme`), `src/components/admin/AdminProjectsView.tsx`
- Test: `tests/components/admin.test.ts`, `tests/components/transitions.test.ts`

**Interfaces:**
- Consumes: `FolderPicker`, `FolderTotal`, `toggleFolder`, `selectedTotal`(Task 5), `api`/`ApiError`(`src/components/admin/api.ts`), `slugify`(지금 `ProjectEditorTab`이 쓰던 것과 같은 import).
- Produces:
  - `fieldForError(code: string | undefined): 'name' | 'slug' | 'folders' | 'form'` — `invalid_name`→name, `invalid_slug`/`slug_taken`→slug, `no_folders`/`would_empty`→folders, 그 밖→form.
  - `CreateProjectForm({ folders: DiscoveredFolder[]; todayKey: string; onCreated: (slug: string) => void; onCancel: () => void })` — 대화상자 없이 그릴 수 있는 본문(테스트용).
  - `CreateProjectDialog({ open: boolean; onOpenChange: (open: boolean) => void; folders: DiscoveredFolder[]; todayKey: string })` — 성공 시 `onOpenChange(false)` 후 `router.push('/admin/p/<slug>')`. 닫힐 때 폼 상태를 버린다(열 때마다 새 폼: `key`를 열린 횟수로).

- [ ] **Step 1: 실패하는 테스트 작성**
  - `fieldForError` 전체 매핑.
  - `CreateProjectForm` 마크업: `이름` 입력, 주소 미리보기 `/` + 자동 slug, `주소 직접 입력` 버튼(연필, `aria-label`), 폴더를 고르지 않았으면 `프로젝트 만들기` 버튼 `disabled`, `합계`.
  - `transitions.test.ts`: CSS에 `@keyframes dialog-in`, `@keyframes dialog-out`, `--animate-fade-out`; `dialog.tsx` 소스에 `data-[state=closed]:animate-dialog-out`.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components` → FAIL.
- [ ] **Step 3: 구현**
  - `dialog.tsx`: 오버레이 `data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out`, 내용 `data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out`(기존 `animate-fade-in` 대체). 키프레임은 `translate`와 겹치지 않게 `scale`/`opacity`만: in `scale 0.96→1, opacity 0→1` 250ms, out 반대 150ms. `fade-out`도 150ms.
  - 대화상자 `className="flex max-w-2xl flex-col gap-0 overflow-hidden p-0"`; 머리(제목 `새 프로젝트`, 설명 `폴더를 골라 프로젝트를 만듭니다. 아이콘과 공개 설정은 만든 뒤 정합니다.`) · 이름/주소 줄 · 폴더 선택기(목록만 `min-h-0 flex-1 overflow-y-auto`) · 바닥(`FolderTotal` 왼쪽, `취소`/`프로젝트 만들기` 오른쪽)은 고정.
  - 주소: 기본은 `slugify(name)` 미리보기, 연필을 누르면 `Input`으로 바뀌어 직접 입력(빈 값이면 다시 자동). 요청 본문 `{ name, slug: 직접 입력했으면 그 값 아니면 undefined, folders: value.selected, moveFrom: value.moveFrom }`. `isPublic`은 보내지 않는다(비공개로 생성).
  - 이름이 비어 있을 때 첫 폴더를 고르면 그 라벨로 이름을 채운다.
  - 오류는 `fieldForError`로 해당 칸 아래에 `text-xs text-destructive`. slug 오류면 주소 입력을 연다.
  - `AdminProjectsView`의 툴바 버튼과 점선 카드가 팝업을 연다.
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 새 프로젝트 팝업"`

---

### Task 7: 프로젝트 수정 공통 레이아웃과 메뉴 전환

**Files:**
- Create: `src/app/admin/p/[slug]/layout.tsx`, `src/components/admin/edit/editSections.ts`, `ProjectEditShell.tsx`, `ProjectEditNav.tsx`, `EditSectionTransition.tsx` (모두 `src/components/admin/edit/`)
- Modify: `src/app/globals.css`
- Test: `tests/components/admin-edit.test.ts` (새), `tests/components/transitions.test.ts`

**Interfaces:**
- Produces:
  - `export type EditSectionKey = 'general' | 'visibility' | 'banner'`
  - `EDIT_SECTIONS: readonly { key: EditSectionKey; label: string; segment: string | null }[]` = 기본 정보(null), 공개 설정('visibility'), 배너('banner')
  - `editSectionHref(slug: string, key: EditSectionKey): string` → `/admin/p/<slug>`, `/admin/p/<slug>/visibility`, `/admin/p/<slug>/banner` (slug는 `encodeURIComponent`)
  - `sectionFromSegment(segment: string | null): EditSectionKey` (모르는 값은 general)
  - `menuTransitionType(from: EditSectionKey, to: EditSectionKey): 'admin-menu-down' | 'admin-menu-up' | null` — 아래 항목으로 가면 down, 위로 가면 up, 같으면 null
  - `ProjectEditNav({ slug: string; active: EditSectionKey })` — 항목은 `AppLink`, 현재 항목 `aria-current="page"`, `transitionTypes={[type]}`
  - `ProjectEditShell({ project: ProjectGroupInfo; children: ReactNode })` — `useSelectedLayoutSegment()`로 현재 항목을 구해 `ProjectEditNav`에 넘긴다.
  - `EditSectionTransition({ children })` — 각 수정 페이지의 내용을 감싼다.
  - `src/app/admin/p/[slug]/layout.tsx`: `getProjectGroup` 없으면 `notFound()`; `<PageTransition><ProjectEditShell project={group}>{children}</ProjectEditShell></PageTransition>`.

- [ ] **Step 1: 실패하는 테스트 작성** — `editSections` 함수 전체(`menuTransitionType('general','banner') === 'admin-menu-down'`, `('banner','visibility') === 'admin-menu-up'`, 같으면 null; `sectionFromSegment('visibility')`, `(null)`, `('x')`; `editSectionHref('a b','banner') === '/admin/p/a%20b/banner'`). `ProjectEditNav` 마크업: `active='visibility'`면 그 링크에만 `aria-current="page"`, 세 링크의 `href`. `transitions.test.ts`: CSS에 `admin-project-header`, `admin-project-nav` 고정 규칙(위 `admin-chrome`과 같은 5개 규칙), `::view-transition-new(.menu-enter-up)`, `::view-transition-new(.menu-enter-down)`, `::view-transition-old(.menu-exit-up)`, `::view-transition-old(.menu-exit-down)`, `::view-transition-new(.section-enter)`, `::view-transition-old(.section-exit)`.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components` → FAIL.
- [ ] **Step 3: 구현**
  - 머리글(`data-slot="project-edit-header"`, `viewTransitionName: 'admin-project-header'`): `← 프로젝트 목록`(`AppLink href="/admin"`), `ProjectIcon size={48}`과 `h1` 이름을 홈 카드와 같은 `projectIconTransitionName`/`projectNameTransitionName` `<ViewTransition share="morph" default="none">`으로 감싼다, `/slug`, 상태 배지(Task 3과 같은 규칙), 오른쪽 `공개 페이지 보기 ↗`(`<a href="/p/<slug>" target="_blank" rel="noreferrer">`).
  - 본문: `lg:grid lg:grid-cols-[13rem_1fr] lg:gap-6`. 메뉴(`data-slot="project-edit-nav"`, `viewTransitionName: 'admin-project-nav'`)는 넓은 화면에서 세로, 좁은 화면에서 머리글 아래 가로 줄.
  - 하이라이트: `TabsIndicator`(`src/components/ui/tabs.tsx:25-76`)와 같은 측정 방식으로 현재 항목의 `offsetTop/offsetLeft/offsetWidth/offsetHeight`를 재서 `translate`와 크기를 옮긴다(`bg-panel-2 rounded-md`, 처음엔 전환 없이, 이후 `duration-300 ease-[cubic-bezier(.2,.7,.2,1)]`). 측정 대상은 `aria-current="page"`인 링크.
  - `EditSectionTransition`: `<ViewTransition enter={{ 'admin-menu-down': 'menu-enter-up', 'admin-menu-up': 'menu-enter-down', default: 'section-enter' }} exit={{ 'admin-menu-down': 'menu-exit-up', 'admin-menu-up': 'menu-exit-down', default: 'section-exit' }} default="none">`. CSS: exit 150ms 페이드 + `translateY(∓8px)`, enter 250ms(지연 없음) 페이드 + `translateY(±12px → 0)`, `section-*`는 페이드만. 키프레임 이름은 `view-slide-*`처럼 기존 `view-*` 규칙을 따른다.
  - **확인할 것:** Next 16의 `Link transitionTypes`가 이 프로젝트 설정(`next.config.ts`에 `experimental.viewTransition` 없음)에서 React 전환 타입으로 전달되는지 브라우저에서 확인한다. 전달되지 않으면 `ProjectEditNav`의 링크 `onClick`에서 `preventDefault()` 후 `startTransition(() => { addTransitionType(type); router.push(href); })`로 바꾼다(수정 키·가운데 클릭은 그대로 둔다).
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 프로젝트 수정 레이아웃과 메뉴 전환"`

---

### Task 8: ① 기본 정보 화면

**Files:**
- Create: `src/app/admin/p/[slug]/page.tsx`, `src/components/admin/edit/GeneralSettings.tsx`, `generalForm.ts`, `SaveBar.tsx` (`src/components/admin/edit/`)
- Modify: `src/components/admin/DeleteProjectDialog.tsx`
- Test: `tests/components/admin-edit.test.ts`

**Interfaces:**
- Consumes: `FolderPicker`, `FolderTotal`, `FolderPickerValue`, `selectedTotal`(Task 5), `fieldForError`(Task 6), `EditSectionTransition`(Task 7), `IconField` + `PendingIcon`(`{ kind: 'none' } | { kind: 'file'; file } | { kind: 'remove' }`), `uploadIcon`/`removeIcon`/`api`.
- Produces:
  - `export interface GeneralForm { name: string; slug: string; folders: FolderPickerValue; icon: PendingIcon }`
  - `generalFormFor(project: ProjectGroupInfo): GeneralForm` — 폴더는 `project.folders` 키, `moveFrom: []`, 아이콘 `{ kind: 'none' }`.
  - `isGeneralDirty(form: GeneralForm, project: ProjectGroupInfo): boolean` — 이름(trim)·slug(trim)·폴더 집합(순서 무시)이 다르거나, `moveFrom`이 비어 있지 않거나, 아이콘이 `none`이 아니면 true.
  - `generalPatch(form: GeneralForm, project: ProjectGroupInfo): { name?: string; slug?: string; folders?: string[]; moveFrom?: FolderMove[] }` — 바뀐 칸만. 폴더 집합이 바뀌었거나 `moveFrom`이 있으면 `folders`와 `moveFrom`을 함께 보낸다.
  - `deleteConfirmMatches(input: string, name: string): boolean` — `input.trim() === name`.
  - `SaveBar({ visible: boolean; pending: boolean; error: string | null; onReset: () => void; onSave: () => void })`
  - `DeleteProjectDialog` props: `{ project: { slug: string; name: string } | null; onOpenChange; onConfirm }` — 이름 입력 칸이 맞아야 `삭제` 버튼 활성.

- [ ] **Step 1: 실패하는 테스트 작성** — `generalFormFor`/`isGeneralDirty`(폴더 순서만 다르면 false, 아이콘 file이면 true)/`generalPatch는 바뀐 칸만 보낸다`(이름만 바꾸면 `{ name }`; slug만 바꾸면 `{ slug }`; moveFrom만 있으면 `{ folders, moveFrom }`)/`deleteConfirmMatches`. `SaveBar` 마크업: `visible=false`면 `data-state="closed"`와 `inert`, `true`면 `data-state="open"`, `저장하지 않은 변경사항이 있습니다`, `되돌리기`, `변경사항 저장`.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/admin-edit.test.ts` → FAIL.
- [ ] **Step 3: 구현**
  - 페이지(server): `getProjectGroup` + `listDiscoveredFolders(db, todayKey)`; `<EditSectionTransition><GeneralSettings key={`${group.updatedAt}:${group.iconUpdatedAt}`} project={group} folders={folders} todayKey={todayKey} /></EditSectionTransition>`. `key`로 저장·새로 고침 뒤 폼을 새 값으로 다시 만든다.
  - 패널 1 `프로젝트`(`IconField`, 이름, 주소 `/p/` 접두어 붙은 입력), 패널 2 `소속 폴더`(`FolderPicker editingSlug={project.slug}` + `FolderTotal`), 패널 3 `위험 구역`(`border-destructive/40`, 설명 `프로젝트를 지워도 사용 기록은 남고 폴더 연결만 사라집니다.`, `프로젝트 삭제` destructive 버튼).
  - 저장: `PATCH` → 아이콘 업로드/삭제(옛 `ProjectEditorTab.tsx` L127-135와 같은 처리, 실패 시 `프로젝트는 저장했지만 대표 이미지를 바꾸지 못했습니다. …`) → slug가 바뀌었으면 `router.replace('/admin/p/<새 slug>')`, 아니면 `router.refresh()`. API 오류는 `fieldForError`로 칸 아래에, `form`이면 `SaveBar` 오류로.
  - `SaveBar`: `fixed inset-x-0 bottom-4 z-40 mx-auto w-[min(40rem,calc(100%-2rem))]`, `rounded-[14px] border border-line-strong bg-panel-2 shadow-2xl`, 열림/닫힘은 `translate-y`·`opacity` 전환(250ms 올라옴 / 150ms 내려감). 페이지 아래에 막대 높이만큼 여백을 둬 마지막 패널이 가리지 않게 한다.
  - 삭제: `DELETE` 후 `router.push('/admin')`.
  - 메뉴를 옮기면 변경사항은 버린다(확인 없음). 흔들림 경고는 넣지 않는다.
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 기본 정보 화면"`

---

### Task 9: ② 공개 설정 화면 (실제 세부 페이지 위에서 편집)

**Files:**
- Create: `src/components/project/visibilityEditor.tsx`, `src/components/admin/edit/VisibilitySettings.tsx`, `src/app/admin/p/[slug]/visibility/page.tsx`
- Modify: `src/components/project/ProjectDetailView.tsx`, `ProjectHero.tsx`, `DayBreakdownPanel.tsx`, `SessionTable.tsx`, `src/app/globals.css`
- Test: `tests/components/visibility-editor.test.ts` (새), 기존 `tests/components/project-detail.test.ts` 통과 유지

**Interfaces:**
- Consumes: `DetailSection`, `DetailVisibility`, `DETAIL_SECTION_LABELS`(`src/shared/detailVisibility.ts`), `EditSectionTransition`, `Switch`, `api`.
- Produces (`visibilityEditor.tsx`):
  - `export interface VisibilityEditorValue { visibility: DetailVisibility; onToggle: (section: DetailSection) => void }`
  - `VisibilityEditorContext = createContext<VisibilityEditorValue | null>(null)`
  - `VisibilitySection({ sections: DetailSection[]; toggle?: DetailSection; hint?: string; children })` — 컨텍스트가 없으면 `<>{children}</>`. 있으면 `<div data-slot="visibility-section" data-hidden>`: 위에 막대(왼쪽 `DETAIL_SECTION_LABELS[toggle]`, 오른쪽 `toggle`이 있으면 `<button aria-pressed>` 눈/눈 감김 아이콘 + `공개`/`비공개`), 내용, 숨김이면 덮개 `<div data-slot="visibility-overlay">`(빗금 + `공개 페이지에서 숨겨짐`, `hint`가 있으면 그 아래). 숨김 = `sections` 중 하나라도 꺼짐.
  - `Concealed({ section: DetailSection; block?: boolean; children })` — 컨텍스트가 없거나 켜져 있으면 `<>{children}</>`. 꺼져 있으면 `<span data-slot="hidden-value" title="공개 페이지에서 숨겨짐">`(인라인: 흐림 + 줄 그음) 또는 `block`이면 `<div data-slot="hidden-value">`(흐림 + 빗금).
- Produces (기존 컴포넌트):
  - `ProjectHero` 선택 prop `morphNames?: boolean`(기본 true). false면 아이콘과 이름을 `ViewTransition` 없이 그린다.
  - `ProjectDetailView` 선택 prop `heroMorphNames?: boolean`(기본 true) → `ProjectHero morphNames`.
- Produces (화면):
  - `VisibilitySettings({ project: ProjectGroupInfo; detail: ProjectDetail; day: DayDetail | null; date: string; todayKey: string })`

감싸는 위치(서버 `publicDetail`/`publicDay`/`publicSession`이 지우는 범위와 같게):

| 위치 | 감싸기 |
|---|---|
| `ProjectDetailView` 활동 패널 + 하루 상세 | `VisibilitySection sections={['daily']} toggle="daily"` |
| 모델 추세 | `VisibilitySection sections={['models','daily']} hint="모델과 일별 활동이 모두 공개되어야 표시됩니다"` |
| 토큰 구성 / 모델 / 클라이언트 / 최근 세션 패널 | 각각 `sections`·`toggle` = `tokenComponents` / `models` / `clients` / `sessions` |
| 화폐 선택 | `Concealed section="cost" block` |
| `ProjectHero` 비용 칸 값·부제 / 활동일 칸 / 활성 시간 칸 | `Concealed` `cost` / `daily` / `activeTime` |
| `DayBreakdownPanel` 비용 칸 / 메시지 칸 / 토큰 종류 / 모델 / 클라이언트 / 세션 | `Concealed` `cost` / `sessions` / `tokenComponents block` / `models block` / `clients block` / `sessions block` |
| `SessionTable` 클라이언트 / 모델 / 활성 시간 / 비용 칸(머리와 각 셀) | `Concealed` `clients` / `models` / `activeTime` / `cost` |

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('컨텍스트가 없으면 감싸기는 아무것도 더하지 않는다', () => {
  const plain = renderToStaticMarkup(createElement('p', null, '내용'));
  expect(renderToStaticMarkup(createElement(VisibilitySection, { sections: ['models'], toggle: 'models' }, createElement('p', null, '내용')))).toBe(plain);
  expect(renderToStaticMarkup(createElement(Concealed, { section: 'cost' }, createElement('p', null, '내용')))).toBe(plain);
});
it('꺼진 섹션은 덮개와 비공개 토글을 보여준다', () => {
  // VisibilityEditorContext.Provider value={{ visibility: { ...DEFAULT_DETAIL_VISIBILITY, models: false }, onToggle() {} }}
  expect(html).toContain('data-slot="visibility-overlay"');
  expect(html).toContain('공개 페이지에서 숨겨짐');
  expect(html).toMatch(/aria-pressed="false"[^>]*>[\s\S]*비공개/);
});
it('모델 추세는 일별 활동이 꺼져도 덮인다', () => { /* sections ['models','daily'], daily: false → overlay + hint */ });
it('세션 표는 비용이 꺼지면 비용 칸을 숨김 표시한다', () => {
  // Provider(cost: false) 안의 SessionTable(isAdmin=false, costUsd 있는 세션) → 'data-slot="hidden-value"' 포함, '폴더' 머리 없음
});
```

  기존 `project-detail.test.ts`는 손대지 않고 통과해야 한다(공개 페이지 마크업 불변).
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/visibility-editor.test.ts` → FAIL.
- [ ] **Step 3: 구현**
  - 페이지(server): `getProjectDetail(db, slug, 'allTime', { includeAdminFields: true, todayKey })`, 하루 상세는 공개 페이지(`src/app/p/[slug]/page.tsx:57-59`)와 같은 방식으로 `includeAdminFields: true`. `<EditSectionTransition><VisibilitySettings … /></EditSectionTransition>`.
  - 위 설정 패널: `세부 페이지 공개`(`isPublic`), `홈 목록에 표시`(`listed`, `isPublic`이 꺼지면 `disabled`), `비용 표시`(`cost`), `활동 시간 표시`(`activeTime`). 오른쪽에 `저장됨 ✓`을 1.5초 동안 페이드로 보여준다. 오류는 패널 아래 `text-destructive`.
  - 저장: 토글 즉시 화면 상태를 바꾸고 `PATCH`(`{ isPublic }` / `{ listed }` / `{ detailVisibility: { [section]: value } }`)를 보낸다. 요청은 순서대로 한 줄로 보내고(이전 요청이 끝난 뒤), 실패하면 그 토글만 되돌린다. `isPublic`/`listed`가 바뀌면 성공 후 `router.refresh()`(머리글 배지 갱신).
  - 아래 미리보기: `<VisibilityEditorContext.Provider>` 안에 `ProjectDetailView initial={detail} initialDay={day} initialDate={date} todayKey={todayKey} isAdmin={false} heroMorphNames={false} />`. 비공개면 미리보기 위에 안내 막대 `세부 페이지가 비공개입니다. 아래 항목 설정은 공개로 바꿀 때 적용됩니다.`를 두고 미리보기를 `opacity-60`으로 흐린다(조작은 그대로 가능).
  - 덮개 CSS: `[data-slot='visibility-overlay']`에 `repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-border) 70%, transparent) 0 6px, transparent 6px 12px)`, 내용 `opacity-35`, 덮개 나타남/사라짐 `transition-opacity duration-250`(덮개는 항상 렌더하고 `data-hidden`으로 opacity만 바꾼다). 줄 그음은 `line-through decoration-faint`.
  - 섹션 감싸기가 `space-y-4` 간격을 깨지 않게 `VisibilitySection` 래퍼는 블록 하나로 렌더한다(활동 + 하루 상세는 `space-y-4` 묶음 안에).
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 실제 세부 페이지 위에서 고르는 공개 설정"`

---

### Task 10: ③ 배너 화면

**Files:**
- Modify: `src/components/admin/BannerBuilder.tsx:53-160`
- Create: `src/components/admin/edit/BannerSection.tsx`, `src/app/admin/p/[slug]/banner/page.tsx`
- Test: `tests/components/admin.test.ts:197-260`

**Interfaces:**
- Produces:
  - `BannerBuilder({ project: ProjectGroupInfo; publicBaseUrl: string; onSaved: () => Promise<void> | void })` — 프로젝트 선택 `Select`와 `projects`/`slug`/`onSelect` props, 프로젝트 없음 분기를 지운다.
  - `BannerSection({ project: ProjectGroupInfo; publicBaseUrl: string })` — `onSaved={() => router.refresh()}`.
  - 페이지: `publicBaseUrl`은 지금 `src/app/admin/page.tsx`와 같은 방식(`process.env.PUBLIC_BASE_URL` trim). `<EditSectionTransition><BannerSection key={group.updatedAt} … /></EditSectionTransition>`.

- [ ] **Step 1: 테스트 고치기** — `admin.test.ts`의 `builder()` 도우미를 새 props로 바꾸고, `expect(html).not.toContain('프로젝트 선택')`(지금 머리의 `SelectTrigger aria-label="프로젝트 선택"`과 안내 `배너를 설정할 프로젝트를 선택하세요.`가 모두 사라짐)과 `expect(html).toContain('배너 생성기')`를 단언한다.
- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/admin.test.ts` → FAIL.
- [ ] **Step 3: 구현** — props 정리 외의 배너 기능은 바꾸지 않는다. 두 칸 배치(`lg:grid-cols-[18rem_1fr]`) 유지.
- [ ] **Step 4: 통과 확인** — `npm run lint && npm test` → PASS.
- [ ] **Step 5: 커밋** — `git commit -m "feat(admin): 프로젝트 수정 페이지의 배너 화면"`

---

### Task 11: 전체 확인

**Files:** 없음(발견한 문제는 해당 Task의 파일에서 고친다)

- [ ] **Step 1: 자동 검증** — `npm run lint`, `npm test`, `npm run build` 모두 성공.
- [ ] **Step 2: 브라우저 확인** — `ADMIN_PASSWORD`를 설정해 `npm run dev`를 띄우고(필요하면 테스트 DB에 Hub 데이터 없이도 프로젝트를 볼 수 있도록 `tests/server/ingest-and-repository.test.ts`의 데이터로 시드), 다음을 직접 확인한다:
  1. `/` → `/admin`: 관리자 머리가 페이지와 함께 나타나고, `/admin` ↔ `/admin/p/x` 이동 때 관리자 머리·사이트 머리글은 움직이지 않으며 카드의 아이콘·이름이 수정 머리글로 이어진다(돌아갈 때 반대로).
  2. 메뉴 기본 정보 → 배너: 내용이 아래에서 올라오고, 배너 → 공개 설정: 위에서 내려온다. 머리글·메뉴는 깜빡이지 않고 하이라이트가 미끄러진다. 브라우저 뒤로가기는 페이드만.
  3. 생성 팝업: 열고 닫을 때 커짐/작아짐 + 페이드, 폴더 행 호버·누름·체크, 칩 나타남/사라짐, 합계 숫자, 옮기기 펼침, 유일한 폴더 옮기기 비활성. 만들면 `/admin/p/<slug>`로 이동.
  4. 기본 정보: 바꾸면 저장 막대가 올라오고 저장 후 내려간다, slug 변경 후 주소와 머리글 갱신, 이름 입력해야 삭제 가능.
  5. 공개 설정: 섹션 토글·덮개 페이드, 비용 끄면 숫자 줄 그음, 저장됨 표시, 비공개면 안내와 흐림, 로그아웃한 창의 `/p/<slug>`와 미리보기가 같은 항목을 보여준다.
  6. OS의 동작 줄이기를 켜고 위 전환이 즉시 바뀌는지, 칩이 남지 않는지, 대화상자가 바로 닫히는지 확인.
- [ ] **Step 3: 커밋** — 고친 것이 있으면 `git commit -m "fix(admin): 브라우저 확인에서 찾은 문제 수정"`

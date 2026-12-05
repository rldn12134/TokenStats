# 임베드 배너 디자인 개편과 모델 아이콘 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**목표:** 임베드 배너를 사이트 분위기의 전체형·카드형 두 모양으로 다시 그리고, 모델을 제공사별 단색 로고·한 색으로 배너와 사이트에 똑같이 표시한다.

**구조:** 먼저 공용 모듈(제공사 판별, 모델 색, 단색 아이콘)을 만들고 사이트에 적용한다. 그다음 배너 설정(모양, 모델 표시, 강조색 프리셋)을 바꾸고, 배너 그리기를 전체형·카드형으로 나눠 다시 쓴다. 마지막으로 임베드 핸들러(대표 이미지 축소, CSP)와 관리자 배너 생성기를 고친다.

**기술 스택:** Next.js 16.5, React 19.3, TypeScript strict, vitest(node, `renderToStaticMarkup`), `sharp`(Next.js와 함께 설치됨), `@lobehub/icons-static-svg`(MIT, 아이콘 마크업만 옮김, 의존성으로 넣지 않음).

**설계 문서:** `docs/superpowers/specs/2026-12-05-banner-redesign-design.md`. 실행자는 이 계획과 설계 문서를 둘 다 읽는다. 목업과 좌표: `docs/superpowers/specs/assets/2026-12-05-banner/`(`mockup-v3-*.jpg`, `mockup-providers.jpg`, `mockup-gpt-colors.jpg`, `mockup-generator-v3.cjs`의 `full`/`card` 함수).

**작업 위치:** worktree `/home/ubuntu/.local/share/opencode/worktree/0a9e6f/shadcn-ui-refresh`(detached HEAD, 최신 `origin/dev` 위). node는 `$HOME/.nvm/versions/node/v24.19.0/bin`(PATH에 없으면 앞에 붙인다).

## 전체 제약

- 사람이 읽는 문구(UI, 주석, `describe`/`it`, 커밋 메시지)는 한국어. 식별자는 영어. 커밋 형식 `기능: …`, `화면 개선: …`, `수정: …`, `테스트: …`.
- 제공사 색(제공사마다 한 색, 버전·등급 무관): Claude `#d97757`, OpenAI 어두운 테마 `#d4d8de`·밝은 테마 `#3b4049`, Gemini `#4f8df8`, Grok `#9aa3ae`, DeepSeek `#4d6bfe`, Qwen `#7b61ff`, GLM `#2bb5c9`, Mistral `#f59e0b`, Meta `#1877f2`, Kimi `#a78bfa`, Cursor `#9aa3ae`, Copilot `#c084fc`. 제공사가 없으면 기존 10색 팔레트 해시, `'기타'`는 `#8a7dff`.
- 아이콘은 lobehub의 **단색** 파일만(`claude`, `openai`, `gemini`, `grok`, `deepseek`, `qwen`, `zhipu`, `mistral`, `meta`, `kimi`, `cursor`, `copilot`), viewBox `0 0 24 24`, `fill`은 모델 색. 원본 색 로고는 쓰지 않는다.
- 강조색 프리셋 12가지(키 → 라벨 → 색, 순서 고정): `blue` 파랑 `#2f7bff`(기본), `sky` 하늘 `#38bdf8`, `teal` 청록 `#2dd4bf`, `green` 초록 `#3fb950`, `lime` 라임 `#a3e635`, `yellow` 노랑 `#facc15`, `orange` 주황 `#ff8a3d`, `red` 빨강 `#f05252`, `pink` 분홍 `#f472b6`, `purple` 보라 `#a78bfa`, `indigo` 남색 `#6366f1`, `gray` 회색 `#9ca3af`.
- 파랑 잔디 6단계: 어두운 `#12151b`, `#0c2650`, `#11408f`, `#1a62d4`, `#3b8bff`, `#9cc8ff` / 밝은 `#eef1f5`, `#cfe0ff`, `#9cc0ff`, `#5f9bff`, `#2f7bff`, `#1a56d6`. 파랑 강조 글자색: 어두운 `#6aa6ff`, 밝은 `#2f7bff`.
- 배너 테마 색: 어두운 패널 `#08090b`, 선 `#1b1e24`, 글자 `#f4f6f9`, 보조 `#8d939e`, 흐림 `#5f6570`, 막대 바탕 `#14171c`, 알약 `#0e1014` / 밝은 패널 `#ffffff`, 선 `#e4e7ec`, 글자 `#0b0d12`, 보조 `#5f6570`, 흐림 `#8d939e`, 막대 바탕 `#eef1f5`, 알약 `#f4f6f9`. 모서리 14px, 폭 520px.
- 배너 SVG는 외부 주소를 참조하지 않는다(이미지·글꼴 모두 `data:`).
- 기존 임베드 주소와 쿼리(`theme`, `accent`, `period`, `tokens`, `cost`, `currency`, `maxModels`, `weeks`, `show`, `hide`)는 계속 동작한다. 기존 DB 열은 바꾸지 않는다. `src/shared/heatmap.ts`는 바꾸지 않는다.
- 검증: `npm test`, `npm run lint`, `npm run build`. 루트에 `AGENTS.md`가 생기면 안 된다.

## 리뷰 집중 항목

1. **예전 임베드 주소:** `accent=39d353`(예전 기본 초록)은 `blue`, `accent=ff0000`은 `red`, `accent=%23f472b6`은 `pink`, 모르는 `layout`·`models` 값은 기본값이어야 한다. 저장된 설정 JSON에 HEX가 있어도 같다. Task 3에 테스트.
2. **긴 이름:** 프로젝트 이름 60자, 모델 이름 50자에서 글자가 패널 밖으로 나가거나 카드형 아래 줄이 겹치면 안 된다(말줄임). Task 4에 테스트.
3. **사용량 0이거나 모델이 없는 프로젝트:** 두 모양 모두 `NaN`이 없고, 카드형 주요 모델 자리에 `—`가 보인다. Task 4에 테스트.
4. **대표 이미지가 깨졌거나 큰 경우와 비공개 프로젝트:** 이미지 처리에 실패해도 배너는 200이고 첫 글자 타일이다. 비공개 프로젝트 배너에도 이미지가 들어간다(배너 공개 규칙과 같음). Task 5에 테스트.
5. **`auto` 테마의 OpenAI 색:** 같은 배너에서 README 배경에 따라 `#d4d8de`/`#3b4049`로 바뀌어야 한다(미디어 쿼리 안의 규칙). Task 4에 테스트.

---

### Task 1: 제공사 판별, 모델 색, 단색 아이콘 공용 모듈

**Files:**
- Create: `src/shared/modelProviders.ts`, `src/shared/modelIcons.ts`, `src/components/ModelMark.tsx`
- Modify: `src/shared/modelColors.ts`
- Test: `tests/shared/modelProviders.test.ts`(새 파일), `tests/shared/visuals.test.ts`(기존 `modelColor` 단언 갱신), `tests/components/charts.test.ts`·`tests/components/home.test.ts`(색이 바뀌어 깨지면 갱신)

**Interfaces:**
- Produces (`modelProviders.ts`):
  - `type ModelProviderKey = 'claude' | 'openai' | 'gemini' | 'grok' | 'deepseek' | 'qwen' | 'glm' | 'mistral' | 'meta' | 'kimi' | 'cursor' | 'copilot'`
  - `interface ModelProvider { key: ModelProviderKey; label: string; color: { dark: string; light: string } }`
  - `modelProvider(name: string): ModelProvider | null` — 소문자로 바꾸고 마지막 `/` 뒤만 본다. 접두사 규칙: `claude`→claude; `gpt`·`o1`·`o3`·`o4`·`codex`·`chatgpt`→openai; `gemini`·`gemma`→gemini; `grok`→grok; `deepseek`→deepseek; `qwen`·`qwq`→qwen; `glm`·`zhipu`→glm; `mistral`·`codestral`·`devstral`·`magistral`→mistral; `llama`→meta; `kimi`·`moonshot`→kimi; `cursor`→cursor; `copilot`→copilot. `o1`·`o3`·`o4`는 이름이 정확히 그것이거나 뒤에 `-`가 올 때만(`o3-mini`는 openai, `ollama`는 아님).
- Produces (`modelColors.ts`): `modelColor(name: string, theme: 'dark' | 'light' = 'dark'): string` — 제공사가 있으면 `provider.color[theme]`, 없으면 기존 팔레트 해시, `'기타'`는 `#8a7dff`. `MODEL_PALETTE`, `OTHER_MODEL_COLOR`, `TOKEN_KIND_COLORS`는 유지.
- Produces (`modelIcons.ts`): `MODEL_ICON_PATHS: Record<ModelProviderKey, string>`(각 SVG의 안쪽 마크업, `<title>` 제거), `modelIconSvg(key: ModelProviderKey, x: number, y: number, size: number, color: string): string`(중첩 `<svg x y width height viewBox="0 0 24 24" fill="color" fill-rule="evenodd">…</svg>`). 파일 맨 위에 출처(`@lobehub/icons-static-svg` 버전)와 MIT 저작권 고지 주석. 원본은 `npm pack @lobehub/icons-static-svg`로 받아 `package/icons/<key>.svg`에서 옮긴다(glm은 `zhipu.svg`).
- Produces (`ModelMark.tsx`, `'use client'` 없음): `ModelMark({ name: string; size?: number /* 기본 12 */; className?: string })` — 제공사가 있으면 `modelColor(name)` 색의 인라인 `<svg aria-hidden="true" data-provider={key}>`, 없으면 같은 색의 둥근 점 `<span aria-hidden="true" data-provider="none">`.

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/shared/modelProviders.test.ts`)

```ts
it.each([
  ['claude-opus-4-5', 'claude'], ['anthropic/claude-sonnet-4', 'claude'], ['gpt-5-codex', 'openai'], ['o3', 'openai'],
  ['o3-mini', 'openai'], ['gemini-2.5-pro', 'gemini'], ['gemma-3', 'gemini'], ['grok-4', 'grok'], ['deepseek-v3.1', 'deepseek'],
  ['qwen3-coder', 'qwen'], ['glm-4.6', 'glm'], ['devstral-medium', 'mistral'], ['llama-4-maverick', 'meta'],
  ['kimi-k2', 'kimi'], ['cursor-small', 'cursor'], ['copilot-chat', 'copilot']
])('%s는 %s 제공사다', (name, key) => expect(modelProvider(name)?.key).toBe(key));
it('맞지 않는 이름은 제공사가 없다', () => {
  for (const name of ['local-llm', 'ollama', 'o30-test', 'mygpt']) expect(modelProvider(name)).toBeNull();
});
it('같은 제공사는 버전과 등급이 달라도 한 색이다', () => {
  expect(modelColor('claude-opus-4')).toBe('#d97757');
  expect(modelColor('claude-haiku-4-5')).toBe('#d97757');
  expect(modelColor('gemini-2.5-flash')).toBe(modelColor('gemini-2.5-pro'));
});
it('OpenAI는 테마에 따라 흑백이다', () => {
  expect(modelColor('gpt-5')).toBe('#d4d8de');
  expect(modelColor('gpt-5', 'light')).toBe('#3b4049');
});
it('제공사가 없으면 기존 팔레트, 기타는 전용 색이다', () => {
  expect(MODEL_PALETTE).toContain(modelColor('local-llm'));
  expect(modelColor('기타')).toBe('#8a7dff');
});
it('아이콘 SVG는 12개 제공사 모두 있고 모델 색으로 칠한다', () => {
  expect(Object.keys(MODEL_ICON_PATHS)).toHaveLength(12);
  const svg = modelIconSvg('claude', 10, 20, 16, '#d97757');
  expect(svg).toMatch(/^<svg x="10" y="20" width="16" height="16" viewBox="0 0 24 24" fill="#d97757"/);
  expect(svg).not.toContain('<title>');
});
it('ModelMark는 제공사가 있으면 아이콘, 없으면 색 점이다', () => {
  expect(renderToStaticMarkup(createElement(ModelMark, { name: 'gpt-5' }))).toContain('data-provider="openai"');
  expect(renderToStaticMarkup(createElement(ModelMark, { name: 'local-llm' }))).toContain('data-provider="none"');
});
```

`visuals.test.ts`의 `expect(MODEL_PALETTE).toContain(modelColor('gpt-5'))`는 `'local-llm'`으로 바꾼다.

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/shared/modelProviders.test.ts`, 모듈이 없어 FAIL.
- [ ] **Step 3: 구현** — 위 인터페이스대로.
- [ ] **Step 4: 통과 확인** — `npx vitest run && npm run lint`(색이 바뀌어 깨진 기존 컴포넌트 테스트는 `modelColor(...)`를 쓰는 단언이면 그대로 통과해야 하고, 고정 색 값을 쓰면 새 값으로 고친다).
- [ ] **Step 5: 커밋** — `기능: 모델 제공사 판별과 제공사별 색, 단색 아이콘 추가`

---

### Task 2: 사이트에 모델 아이콘 적용

**Files:**
- Modify: `src/components/charts/RankingList.tsx`, `src/components/project/ProjectDetailView.tsx`, `src/components/project/DayBreakdownPanel.tsx`, `src/components/project/SessionTable.tsx`, `src/components/home/ProjectCard.tsx`, `src/components/charts/ModelStackChart.tsx`
- Test: `tests/components/charts.test.ts`, `tests/components/project-detail.test.ts`, `tests/components/home.test.ts`

**Interfaces:**
- Consumes: Task 1의 `ModelMark`, `modelColor`.
- `RankingList`의 항목에 `mark?: ReactNode`를 추가한다. 있으면 색 사각형 대신 그것을 그린다. 막대 색은 지금처럼 `color`.
- 모델 목록(상세 모델 순위, 하루 상세 모델 목록)은 `mark: <ModelMark name={m.model} />`과 `color: modelColor(m.model)`을 넘긴다. 클라이언트 목록은 바꾸지 않는다.
- `SessionTable` 모델 열, `ProjectCard` 주요 모델, `ModelStackChart` 범례와 툴팁의 색 점을 `ModelMark`로 바꾼다(`'기타'`는 `ModelMark`가 색 점으로 그림). 누적 차트 층 색은 `buildStackLayers`가 쓰는 `modelColor`를 그대로 따른다.

- [ ] **Step 1: 테스트 추가**

```ts
it('모델 순위는 제공사 아이콘을, 클라이언트 순위는 색 사각형을 그린다', ...);
// 상세 모델 RankingList: 'data-provider="claude"' 포함 / 클라이언트 RankingList: data-provider 없음
it('세션 표와 홈 카드의 모델 표시가 아이콘이다', ...);
// SessionTable(models:{'gpt-5':1}) → 'data-provider="openai"', ProjectCard(models:[{model:'claude-opus-4',…}]) → 'data-provider="claude"'
it('누적 차트 범례는 기타를 색 점으로, 제공사 모델을 아이콘으로 그린다', ...);
// trend models ['claude-opus-4','local-llm','기타'] → 'data-provider="claude"' 1개 이상, 'data-provider="none"' 2개 이상
```

- [ ] **Step 2: 실패 확인 → Step 3: 구현 → Step 4: 통과 확인** — `npx vitest run && npm run lint && npm run build`
- [ ] **Step 5: 커밋** — `화면 개선: 사이트의 모델 표시를 제공사 단색 아이콘으로 변경`

---

### Task 3: 배너 설정(모양, 모델 표시, 강조색 프리셋)과 하위 호환

**Files:**
- Create: `src/shared/bannerAccents.ts`
- Modify: `src/shared/bannerConfig.ts`, `src/components/admin/BannerBuilder.tsx`(강조색 입력만)
- Test: `tests/shared/banner.test.ts`(설정 부분)

**Interfaces:**
- Produces (`bannerAccents.ts`):
  - `BANNER_ACCENT_KEYS`(전체 제약의 12개, 순서 고정), `type BannerAccent`
  - `interface AccentPalette { label: string; color: string; dark: { grass: readonly string[]; token: string }; light: { grass: readonly string[]; token: string } }`
  - `BANNER_ACCENTS: Record<BannerAccent, AccentPalette>` — 파랑은 전체 제약의 값 그대로. 나머지는 같은 원리로 만든다: 0단계는 테마 빈 칸 색(`#12151b`/`#eef1f5`), 1~5단계는 어두운 테마에서 어두운 색 → 밝은 색, 밝은 테마에서 옅은 색 → 진한 색. `token`은 어두운 테마에서 강조색보다 조금 밝게, 밝은 테마에서 조금 진하게(흰 배경 대비 3:1 이상).
  - `nearestAccent(hex: string): BannerAccent` — RGB 유클리드 거리로 가장 가까운 프리셋.
  - `LEGACY_DEFAULT_ACCENT = '#39d353'`
- Produces (`bannerConfig.ts`):
  - `BannerConfig`에 `layout: 'full' | 'card'`(기본 `'full'`), `modelMarker: 'icon' | 'color'`(기본 `'icon'`)를 추가하고 `accent`의 타입을 `BannerAccent`(기본 `'blue'`)로 바꾼다. `BANNER_LAYOUTS`, `BANNER_MODEL_MARKERS` 상수와 라벨(`전체형`/`카드형`, `로고`/`색`)을 내보낸다.
  - `normalizeAccentValue(value: unknown): BannerAccent | null` — 프리셋 키면 그대로; HEX(`#rrggbb`, `rrggbb`, `#rgb`, `rgb`)면 예전 기본 초록은 `'blue'`, 그 밖에는 `nearestAccent`; 나머지 `null`. 기존 `normalizeAccent`는 이것으로 대체한다(사용처 갱신).
  - `parseBannerQuery`가 `layout`, `models`(→ `modelMarker`)를 읽는다. `bannerConfigToQuery`는 기본값과 다를 때 `layout=`, `models=`, `accent=<키>`를 쓴다.
- `BannerBuilder`의 강조색 자유 입력을 색 견본 버튼 12개(`role="radiogroup"`, 각 버튼 `role="radio"`, `aria-checked`, `aria-label`=한국어 라벨, 배경=`color`)로 바꾼다. 다른 UI는 Task 5에서 바꾼다.

- [ ] **Step 1: 설정 테스트 갱신·추가** (`tests/shared/banner.test.ts`의 `'배너 설정'` describe)

```ts
it('기본값은 전체형, 로고, 파랑이다', () => {
  expect(DEFAULT_BANNER_CONFIG).toMatchObject({ layout: 'full', modelMarker: 'icon', accent: 'blue' });
});
it('예전 HEX 강조색을 가까운 프리셋으로 바꾸고 예전 기본 초록은 파랑이다', () => {   // 리뷰 집중 1
  expect(parseBannerQuery(new URLSearchParams('accent=39d353')).accent).toBe('blue');
  expect(parseBannerQuery(new URLSearchParams('accent=ff0000')).accent).toBe('red');
  expect(parseBannerQuery(new URLSearchParams('accent=%23f472b6')).accent).toBe('pink');
  expect(parseBannerQuery(new URLSearchParams('accent=purple')).accent).toBe('purple');
  expect(normalizeBannerConfig({ accent: '#39d353' }).accent).toBe('blue');
  expect(parseBannerQuery(new URLSearchParams('accent=zzz')).accent).toBe('blue');
});
it('모양과 모델 표시를 쿼리로 바꾸고 모르는 값은 무시한다', () => {
  expect(parseBannerQuery(new URLSearchParams('layout=card&models=color'))).toMatchObject({ layout: 'card', modelMarker: 'color' });
  expect(parseBannerQuery(new URLSearchParams('layout=wide&models=x'))).toMatchObject({ layout: 'full', modelMarker: 'icon' });
});
it('새 설정도 최소 쿼리로 왕복한다', () => {
  const config = { ...DEFAULT_BANNER_CONFIG, layout: 'card' as const, modelMarker: 'color' as const, accent: 'teal' as const };
  const query = bannerConfigToQuery(config);
  expect(query).toContain('layout=card');
  expect(parseBannerQuery(new URLSearchParams(query))).toEqual(config);
});
it('프리셋은 12개이고 잔디 6단계를 가진다', () => {
  expect(BANNER_ACCENT_KEYS).toHaveLength(12);
  for (const key of BANNER_ACCENT_KEYS) {
    for (const theme of ['dark', 'light'] as const) {
      expect(BANNER_ACCENTS[key][theme].grass).toHaveLength(6);
      expect(BANNER_ACCENTS[key][theme].grass[0]).toBe(theme === 'dark' ? '#12151b' : '#eef1f5');
    }
  }
  expect(BANNER_ACCENTS.blue.dark.grass).toEqual(['#12151b', '#0c2650', '#11408f', '#1a62d4', '#3b8bff', '#9cc8ff']);
});
```

기존 `'강조 색을 정규화한다'` 테스트는 `normalizeAccentValue`에 맞게 바꾼다.

- [ ] **Step 2: 실패 확인 → Step 3: 구현 → Step 4: 통과 확인** — `npx vitest run && npm run lint`(배너 그리기 코드가 `config.accent`를 HEX로 쓰던 곳은 `BANNER_ACCENTS[config.accent].color`로 임시 연결해 빌드가 깨지지 않게 한다. Task 4에서 다시 쓴다.)
- [ ] **Step 5: 커밋** — `기능: 배너 모양·모델 표시 설정과 강조색 프리셋 12가지 추가`

---

### Task 4: 배너 그리기 — 전체형과 카드형

**Files:**
- Create: `src/shared/banner/theme.ts`(테마 색, `<style>` 생성), `src/shared/banner/parts.ts`(대표 이미지 타일, 기간 알약, 모델 표시, 말줄임), `src/shared/banner/fullLayout.ts`, `src/shared/banner/cardLayout.ts`, `src/shared/bannerFont.ts`(생성 파일), `scripts/generate-banner-font.mjs`
- Modify: `src/shared/bannerSvg.ts`(진입점과 `renderMessageSvg`만 남김)
- Test: `tests/shared/banner.test.ts`(`renderBannerSvg` 부분 다시 씀)

**Interfaces:**
- Consumes: Task 1의 `modelProvider`, `modelColor`, `modelIconSvg`; Task 3의 `BannerConfig`, `BANNER_ACCENTS`; 기존 `buildContributionGrid`(`src/shared/contribution.ts`, 6단계).
- Produces: `renderBannerSvg(summary: ProjectSummary, config: BannerConfig, options?: { todayKey?: string; iconHref?: string | null }): string` — `config.layout`으로 전체형/카드형을 고른다. `iconHref`가 있으면 `<image href=… preserveAspectRatio="xMidYMid slice">`를 둥근 사각 `clipPath`에 넣고, 없으면 첫 글자 타일(`Array.from(name.trim())[0]?.toUpperCase() ?? '?'`, 테마 타일 그라데이션).
- `bannerFont.ts`: `export const BANNER_FONT_CSS: string` — `@font-face{font-family:Figtree;src:url(data:font/woff2;base64,…) format('woff2');font-weight:300 900}`. `scripts/generate-banner-font.mjs`가 `node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2`를 읽어 이 파일을 만든다(파일 맨 위에 "생성 파일, 직접 고치지 않음"과 OFL 고지). `renderBannerSvg`는 항상 이 규칙을 `<style>`에 넣는다(내 결정: 서버와 미리보기가 같은 글꼴을 쓰고 별도 옵션이 필요 없음).
- 공통: 글꼴 `Figtree, Pretendard, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`. `theme: 'auto'`면 어두운 값이 기본이고 `@media (prefers-color-scheme: light)` 안에서 밝은 값으로 바꾼다. 테마마다 다른 색(테마 색, 잔디 단계, 강조 글자색, OpenAI 모델 색)은 CSS 변수나 클래스로 처리한다. 모델 색이 테마마다 같으면 속성 값으로 바로 써도 된다.
- 전체형: 설계 문서 2절 "전체형"과 목업 v3(`mockup-generator-v3.cjs`의 `full`) 좌표. 머리(대표 이미지 28px, 이름, 기간 알약), 수치 3칸, 구분선, 사용 모델 `maxModels`개(행 간격 36px, 모델 표시 16px), 구분선, 잔디(`weeks`주, 월 라벨, "최근 N주 · M일"), 오른쪽 아래 "TokenStats". `show` 설정에 따라 구역을 빼고 높이를 계산한다. 모델 순위 표시가 켜지면 이름 앞에 `#1`.
- 카드형: 설계 문서 2절 "카드형"과 목업 v3의 `card` 좌표. 대표 이미지 44px, 이름, `/slug`, 알약, 큰 토큰 숫자, 16주 작은 잔디, 구분선, 비용·활성 시간·주요 모델(남은 폭에 맞는 만큼, 최대 3개, 없으면 `—`).
- 모델 표시: `config.modelMarker === 'icon'`이고 제공사가 있으면 `modelIconSvg`, 아니면 색 점. 막대 색은 `modelColor`.
- 말줄임: 프로젝트 이름은 전체형 28자, 카드형 24자, 모델 이름은 전체형 34자, 카드형 주요 모델은 폭 계산으로(글자 폭 추정치 사용).
- `renderMessageSvg(message, theme)`: 새 테마 색과 모서리 14px.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('전체형은 대표 이미지, 수치, 설정한 개수의 모델, 잔디를 그린다', () => {
  const svg = renderBannerSvg(summaryWith6Models, { ...DEFAULT_BANNER_CONFIG, maxModels: 5 }, { todayKey: TODAY, iconHref: 'data:image/png;base64,AAAA' });
  expect(svg).toContain('href="data:image/png;base64,AAAA"');
  expect(svg.match(/data-model-row/g)).toHaveLength(5);
  expect(svg).toContain('data-testid="activity-heatmap"');
  expect(svg).toContain('@font-face{font-family:Figtree');
  expect(svg).not.toMatch(/href="https?:/);
});
it('로고 모드는 제공사 모델만 아이콘, 색 모드는 모두 색 점이다', () => {
  const icon = renderBannerSvg(summary /* claude-opus-4, local-llm */, DEFAULT_BANNER_CONFIG, { todayKey: TODAY });
  expect(icon).toContain('fill="#d97757"');
  expect(icon.match(/viewBox="0 0 24 24"/g)).toHaveLength(1);
  const color = renderBannerSvg(summary, { ...DEFAULT_BANNER_CONFIG, modelMarker: 'color' }, { todayKey: TODAY });
  expect(color).not.toContain('viewBox="0 0 24 24"');
});
it('대표 이미지가 없으면 첫 글자 타일이다', () => {
  expect(renderBannerSvg({ ...summary, name: '토큰 앱' }, DEFAULT_BANNER_CONFIG, { todayKey: TODAY })).toContain('>토<');
});
it('카드형은 16주 작은 잔디와 주요 모델을 그리고, 모델이 없으면 대시다', () => {   // 리뷰 집중 3
  const card = renderBannerSvg(summary, { ...DEFAULT_BANNER_CONFIG, layout: 'card' }, { todayKey: TODAY });
  expect(card).toContain('data-testid="mini-heatmap"');
  expect(card.match(/data-mini-cell/g)!.length).toBeLessThanOrEqual(16 * 7);
  const empty = renderBannerSvg({ ...summary, tokens: 0, costUsd: 0, models: [], daily: [] }, { ...DEFAULT_BANNER_CONFIG, layout: 'card' }, { todayKey: TODAY });
  expect(empty).toContain('—');
  expect(empty).not.toContain('NaN');
});
it('사용량 0인 전체형에도 NaN이 없다', ...);                       // 리뷰 집중 3
it('긴 이름은 말줄임한다', () => {                                // 리뷰 집중 2
  const long = { ...summary, name: '가'.repeat(60), models: [{ model: 'claude-' + 'x'.repeat(50), tokens: 10, share: 1 }] };
  for (const layout of ['full', 'card'] as const) {
    const svg = renderBannerSvg(long, { ...DEFAULT_BANNER_CONFIG, layout }, { todayKey: TODAY });
    expect(svg).toContain('…');
    expect(svg).not.toContain('가'.repeat(40));
  }
});
it('자동 테마는 밝은 배경용 규칙과 OpenAI 진한 회색을 미디어 쿼리에 둔다', () => {   // 리뷰 집중 5
  const svg = renderBannerSvg({ ...summary, models: [{ model: 'gpt-5', tokens: 10, share: 1 }] }, { ...DEFAULT_BANNER_CONFIG, theme: 'auto' }, { todayKey: TODAY });
  expect(svg).toMatch(/@media \(prefers-color-scheme: light\)\{[^}]*#3b4049/);
  expect(svg).toContain('#d4d8de');
});
it('보라 강조색은 보라 잔디와 강조 글자색을 쓴다', ...);          // BANNER_ACCENTS.purple.dark.grass[5]와 token 포함
it('꺼 둔 항목은 두 모양 모두에서 빠진다', ...);                 // show.cost=false → '비용' 미포함 등
it('사용자 입력 문자열을 XML 이스케이프한다', ...);              // 기존 테스트 유지
```

`summary`, `summaryWith6Models` 픽스처는 기존 테스트의 것을 바탕으로 만든다. 속성 이름(`data-model-row`, `data-mini-cell`, `data-testid`)은 이 테스트가 정한다.

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/shared/banner.test.ts`
- [ ] **Step 3: 구현** — 먼저 `node scripts/generate-banner-font.mjs`로 `bannerFont.ts`를 만든다. 그다음 위 인터페이스대로.
- [ ] **Step 4: 통과 확인** — `npx vitest run && npm run lint && npm run build`
- [ ] **Step 5: 커밋** — `화면 개선: 배너를 사이트 분위기의 전체형과 카드형으로 다시 그림`

---

### Task 5: 임베드 핸들러(대표 이미지, CSP)와 관리자 배너 생성기

**Files:**
- Create: `src/server/banner/iconDataUri.ts`
- Modify: `src/server/http/handlers.ts`(`handleGetBannerSvg`를 async로), `src/app/embed/[slug]/route.ts`(필요하면 await), `src/components/admin/BannerBuilder.tsx`, `package.json`(`sharp`를 직접 의존성으로, 설치된 버전과 같게), `next.config.ts`(`serverExternalPackages`에 `sharp` 추가가 필요하면)
- Test: `tests/server/handlers.test.ts`(배너 부분), `tests/server/bannerIcon.test.ts`(새 파일), `tests/components/admin.test.ts`(필요하면)

**Interfaces:**
- Consumes: Task 3·4의 설정과 `renderBannerSvg(…, { iconHref })`. 기존 `getProjectIcon(db, slug)`.
- Produces (`iconDataUri.ts`): `bannerIconDataUri(db: Db, slug: string, iconUpdatedAt: string | null): Promise<string | null>`
  - 이미지가 없으면 `null`.
  - `sharp`로 96×96(`fit: 'cover'`) PNG로 줄여 `data:image/png;base64,…`.
  - 실패하면 원본이 131,072바이트 이하일 때만 원본 mime으로 `data:` 주소, 아니면 `null`.
  - 결과(`null` 포함)는 `slug + '\0' + iconUpdatedAt` 키로 최대 50개 메모리 캐시(가장 오래 쓰지 않은 것부터 버림).
- `handleGetBannerSvg(db, rawSlug, request): Promise<Response>` — 기존 동작 + `iconHref: await bannerIconDataUri(...)`. 배너는 공개 여부와 관계없이 그린다(기존 규칙).
- `SVG_HEADERS`의 CSP: `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:`.
- `BannerBuilder`:
  - "배너 모양"(`SegmentedControl`: 전체형/카드형), "모델 표시"(`SegmentedControl`: 로고/색) 추가.
  - 카드형이면 잔디 기간, 모델 순위, 모델별 토큰 입력을 `disabled`로 하고 "카드형은 폭에 맞는 만큼만(최대 3개) 보입니다" 안내.
  - 미리보기용 대표 이미지: 프로젝트에 `iconUpdatedAt`이 있으면 `/api/projects/<slug>/icon?v=…`를 `fetch`해 `FileReader`로 `data:` 주소로 바꿔 `iconHref`로 넘긴다. 받는 동안과 실패 시에는 `null`(첫 글자 타일). 프로젝트나 이미지가 바뀌면 다시 받고, 이전 요청은 무시한다.
  - 저장, 되돌리기, 초기화, 임베드 코드 복사는 그대로.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// tests/server/bannerIcon.test.ts
it('대표 이미지를 96px PNG data 주소로 줄인다', async () => {
  // sharp로 만든 300×200 PNG를 setProjectIcon으로 저장
  const uri = await bannerIconDataUri(db, 'app', iconUpdatedAt);
  expect(uri).toMatch(/^data:image\/png;base64,/);
  const meta = await sharp(Buffer.from(uri!.split(',')[1], 'base64')).metadata();
  expect([meta.width, meta.height]).toEqual([96, 96]);
});
it('이미지가 없으면 null이다', ...);
it('처리할 수 없는 큰 이미지는 null, 작은 이미지는 원본을 쓴다', ...);   // 리뷰 집중 4: PNG 머리만 있는 깨진 바이트 200KB → null, 1KB → data:image/png
it('같은 이미지는 캐시에서 돌려준다', ...);                              // 두 번째 호출 때 getProjectIcon을 다시 읽지 않음(vi.spyOn 또는 호출 수)

// tests/server/handlers.test.ts
it('배너에 대표 이미지가 data 주소로 들어가고 CSP가 data 이미지와 글꼴을 허용한다', async () => {
  const res = await handleGetBannerSvg(db, 'app.svg', new Request('http://x/embed/app.svg'));
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('href="data:image/png;base64,');
  expect(res.headers.get('content-security-policy')).toContain('img-src data:');
  expect(res.headers.get('content-security-policy')).toContain('font-src data:');
});
it('비공개 프로젝트 배너에도 대표 이미지가 들어간다', ...);              // 리뷰 집중 4
it('대표 이미지가 깨져 있어도 배너는 200이고 첫 글자 타일이다', ...);   // 리뷰 집중 4
it('카드형 쿼리를 따른다', ...);                                        // ?layout=card → data-testid="mini-heatmap"
```

기존 `handleGetBannerSvg` 테스트는 `await`로 바꾼다.

- [ ] **Step 2: 실패 확인 → Step 3: 구현 → Step 4: 통과 확인** — `npx vitest run && npm run lint && npm run build`. 추가로 `NEXT_STANDALONE=1 npm run build` 뒤 `.next/standalone/node_modules/sharp`가 있는지 확인하고, 없으면 `next.config.ts`에서 포함되게 한다. 확인 후 일반 빌드를 다시 한다.
- [ ] **Step 5: 커밋** — `기능: 배너에 대표 이미지를 넣고 관리자 생성기에 모양·모델 표시 선택 추가`

---

### Task 6: 브라우저 확인

**Files:**
- Modify: 확인 중 발견한 문제의 수정만

- [ ] **Step 1:** 운영 빌드를 가짜 데이터 DB로 띄운다(대표 이미지가 있는 공개 프로젝트, 비공개 프로젝트, 사용량 0 프로젝트, 여러 제공사 모델 포함).
- [ ] **Step 2:** GitHub 어두운(`#0d1117`)·밝은(`#ffffff`) 배경 위에 `<img>`로 넣은 배너를 스크린샷한다: 전체형·카드형, 테마 `dark`·`light`·`auto`(브라우저 색 구성표 바꾸기), 강조색 2가지 이상, 모델 표시 로고/색, `maxModels` 1·5·10. 목업 v3와 비교한다.
- [ ] **Step 3:** 사이트(홈 카드, 상세 모델 순위·하루 상세·세션 표·누적 차트 범례와 툴팁)에서 아이콘과 색을 확인한다.
- [ ] **Step 4:** 관리자 배너 생성기: 모양·모델 표시·강조색 선택, 카드형에서 비활성 항목, 대표 이미지 미리보기, 임베드 코드의 쿼리.
- [ ] **Step 5:** 문제를 고쳤으면 `npm test && npm run lint && npm run build` 후 `수정: …`으로 커밋.

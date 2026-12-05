# 배너 다듬기 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 배너에 직접 입력하는 하단 문구를 넣고, 전체형·카드형 여백을 목업대로 맞추고, 배너 글꼴을 Pretendard(쓰인 글자만 잘라 넣기)로 바꾸고, 사이트 스크롤바를 통일한다.

**Architecture:** 설정에 `footerText`를 더하고 두 레이아웃이 오른쪽 아래에 그린다. 레이아웃은 마지막으로 그린 내용의 아래 끝(`inkBottom`)을 기준으로 높이를 정한다. 서버 임베드 핸들러는 한 번 그린 SVG에서 굵기별 글자를 모아 `subset-font`로 Pretendard를 잘라 `fontCss`로 넣고 다시 그린다. 관리자 미리보기는 브라우저에서 그리지 않고 서버 배너 주소를 `<img>`로 불러온다.

**Tech Stack:** Next.js 16, TypeScript, vitest, `subset-font` 2.10(BSD-3-Clause, harfbuzzjs wasm), `pretendard` 1.3.9 정적 woff2.

**Spec:** `docs/superpowers/specs/2026-12-05-banner-polish-design.md`

## Global Constraints

- 사람이 읽는 글(UI, 주석, 테스트 이름, 커밋 메시지)은 한국어, 식별자는 영어.
- 하단 문구 기본값: `TokenStats (Made By. rldn12134)`. 최대 60자(코드 포인트 기준, 넘으면 자름), 앞뒤 공백 제거, 제어 문자 제거. 빈 문자열이면 그리지 않는다.
- 쿼리 이름: `footer` (`footer=`이면 문구 없음).
- 하단 문구 글자: 9.5px, `class="fa"`, `font-weight="600"`, `text-anchor="end"`, x = `BANNER_WIDTH - PAD`.
- 전체형 모델 행 간격 44px.
- 카드형 여백(그린 픽셀 기준): 위 20px, 아래는 문구 있음 16px / 없음 18px. 기본 데이터에서 높이 문구 있음 247, 없음 226.
- 배너 글꼴 이름 순서: `Pretendard, -apple-system, 'Segoe UI', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`.
- Pretendard 굵기: 400 Regular, 500 Medium, 600 SemiBold, 700 Bold (`node_modules/pretendard/dist/web/static/woff2/Pretendard-<이름>.woff2`).
- 글꼴 캐시 최대 200개(오래 안 쓴 것부터 버림). 글꼴 실패 시 글꼴 없이 정상 200 응답.
- 스크롤바: 막대 `#272b33`, 마우스 올림 `#3a3f49`, 바탕 투명, 얇게.
- 명령 전에 `export PATH=$HOME/.nvm/versions/node/v24.19.0/bin:$PATH`.

## Review Focus

1. 하단 문구에 `<`, `&`, 이모지, 제어 문자, 61자 이상이 들어올 때: SVG가 깨지지 않고 잘린 문구가 보여야 한다 → Task 1·2 테스트.
2. 전체형에서 잔디를 끄거나 모든 항목을 끈 경우: 하단 문구가 마지막 내용과 겹치지 않고 높이가 줄어야 한다 → Task 2 테스트.
3. 같은 배너를 동시에 여러 번 요청할 때: 같은 글자 조합은 한 번만 잘라야 한다(진행 중인 작업 공유) → Task 3 테스트.
4. 글꼴 파일이 없거나 잘라내기가 실패할 때: 배너는 200, `@font-face` 없음 → Task 3 테스트.
5. 관리자 미리보기에서 저장 직후나 대표 이미지를 바꾼 직후: 브라우저 캐시의 예전 배너가 보이면 안 된다(주소에 매번 새 `preview` 값) → Task 4 테스트.

---

### Task 1: 하단 문구 설정

**Files:**
- Modify: `src/shared/bannerConfig.ts`
- Modify: `README.md` (배너 쿼리 파라미터 설명에 `footer` 추가)
- Test: `tests/shared/banner.test.ts` (`describe('배너 설정')`)

**Interfaces:**
- Produces: `BannerConfig.footerText: string`, `DEFAULT_FOOTER_TEXT = 'TokenStats (Made By. rldn12134)'`, `MAX_FOOTER_CHARS = 60`, `normalizeFooterText(value: unknown): string | null` (문자열이 아니면 null).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('하단 문구 기본값과 쿼리, 빈 값으로 제거', () => {
  expect(DEFAULT_BANNER_CONFIG.footerText).toBe('TokenStats (Made By. rldn12134)');
  expect(parseBannerQuery(new URLSearchParams('footer=github.com/me')).footerText).toBe('github.com/me');
  expect(parseBannerQuery(new URLSearchParams('footer=')).footerText).toBe('');
  expect(parseBannerQuery(new URLSearchParams('')).footerText).toBe(DEFAULT_FOOTER_TEXT);
});
it('하단 문구는 공백·제어 문자를 지우고 60자로 자른다', () => {
  expect(normalizeFooterText('  a\u0007b  ')).toBe('ab');
  expect(normalizeFooterText('가'.repeat(70))).toBe('가'.repeat(60));
  expect(normalizeFooterText('😀'.repeat(61))).toBe('😀'.repeat(60));
  expect(normalizeFooterText(3)).toBeNull();
  expect(normalizeBannerConfig({ footerText: 3 }).footerText).toBe(DEFAULT_FOOTER_TEXT);
});
it('하단 문구도 최소 쿼리로 왕복한다', () => {
  const cfg = { ...DEFAULT_BANNER_CONFIG, footerText: 'a, b & c' };
  expect(parseBannerQuery(new URLSearchParams(bannerConfigToQuery(cfg))).footerText).toBe('a, b & c');
  expect(bannerConfigToQuery({ ...DEFAULT_BANNER_CONFIG, footerText: '' })).toBe('footer=');
  expect(bannerConfigToQuery(DEFAULT_BANNER_CONFIG)).toBe('');
});
```

- [ ] **Step 2: `npx vitest run tests/shared/banner.test.ts` → 새 테스트 FAIL 확인**
- [ ] **Step 3: 구현.** `normalizeBannerConfig`는 `typeof source.footerText === 'string'`일 때만 `normalizeFooterText` 결과를 쓴다. `parseBannerQuery`의 partial에 `footerText: params.get('footer')`(없으면 null → 기본값 유지). `bannerConfigToQuery`는 다르면 `params.set('footer', config.footerText)`. 제어 문자 범위는 `parts.ts`의 `XML_FORBIDDEN`과 같게(`[\u0000-\u001F\u007F￾￿]`, 줄바꿈·탭 포함 모두 제거). 쿼리 설명 주석과 README에 `footer` 추가.
- [ ] **Step 4: 테스트 PASS, `npm run lint` 통과**
- [ ] **Step 5: 커밋** `기능: 배너 하단 문구 설정(footer) 추가`

### Task 2: 레이아웃 — 하단 문구, 모델 간격, 여백

**Files:**
- Modify: `src/shared/banner/fullLayout.ts`, `src/shared/banner/cardLayout.ts`, `src/shared/banner/parts.ts` (공통 `footerText()` 도우미)
- Test: `tests/shared/banner.test.ts` (`describe('renderBannerSvg')`)

**Interfaces:**
- Consumes: Task 1의 `config.footerText`.
- Produces: `parts.ts`의 `bannerFooter(baselineY: number, content: string): string` — 문구를 `fitText(content, MAX_FOOTER_CHARS, INNER, 9.5, 600)`로 줄여 Global Constraints의 글자 속성으로 그리고 `data-testid="banner-footer"`가 달린 `<text>`를 돌려준다.

**값(목업 측정값, 그대로 쓴다):**
- 전체형: `MODEL_ROW = 44`. 모델 행 기준선 `y = top + 54 + i * 44`, 막대 두 개 `y + 11`. 모델 구역 높이 `50 + n * 44`.
- 전체형 각 구역은 `inkBottom`(구역 top부터 그린 내용 아래 끝까지)을 가진다: 수치 55, 모델 `25 + n * 44`, 잔디 `50 + gridHeight`. 잔디 구역 높이는 `50 + gridHeight`로 바꾼다(아래 14px 제거). 구역이 하나도 없으면 머리 아래 끝 46.
- 전체형 높이: `ink = Math.round(마지막 구역 top + inkBottom)`(먼저 반올림해 기준선과 높이가 정수로 맞게). 문구 있음 → 기준선 `ink + 25`, 높이 `기준선 + 20`. 문구 없음 → 높이 `ink + 22`.
- 카드형: 머리·가운데·아래 줄의 좌표는 지금 그대로다. 높이만 바꾼다. `ink` = 아래 줄이 있으면 `아래 줄 top + 48`(값 기준선 +3), 없고 가운데 줄이 있으면 잔디가 있을 때 `가운데 top + 20 + 7*(MINI_CELL+MINI_GAP) - MINI_GAP`, 잔디 없이 토큰만 있으면 `가운데 top + 67`, 둘 다 없으면 머리 아래 끝 64. 문구 있음 → 기준선 `ink + 21`, 높이 `기준선 + 18`. 문구 없음 → 높이 `ink + 18`.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('카드형 높이는 문구 있음 247, 없음 226이고 문구를 오른쪽 아래에 쓴다', () => {
  const card = { ...DEFAULT_BANNER_CONFIG, layout: 'card' as const };
  const withFooter = renderBannerSvg(base, card, { todayKey: TODAY });
  expect(withFooter).toContain('height="247"');
  expect(withFooter).toMatch(/<text x="498" y="229"[^>]*data-testid="banner-footer"[^>]*>TokenStats \(Made By\. rldn12134\)</);
  const without = renderBannerSvg(base, { ...card, footerText: '' }, { todayKey: TODAY });
  expect(without).toContain('height="226"');
  expect(without).not.toContain('banner-footer');
});
it('전체형 모델 행 간격은 44px이다', () => {
  const svg = renderBannerSvg(summaryWith6Models, { ...DEFAULT_BANNER_CONFIG, maxModels: 3 }, { todayKey: TODAY });
  const ys = [...svg.matchAll(/<text x="[\d.]+" y="([\d.]+)"[^>]*>#\d</g)].map((m) => Number(m[1]));
  expect(ys[1] - ys[0]).toBe(44);
  expect(ys[2] - ys[1]).toBe(44);
});
it('전체형 문구는 마지막 내용 아래 25px 기준선, 패널 끝까지 20px이고 없으면 22px 여백만 남긴다', () => {
  // 잔디·모델 등 구성마다: 문구 있음 높이 - 없음 높이 = 23, 문구 기준선 = 높이 - 20
  for (const show of [{}, { graph: false }, { graph: false, models: false }, { tokens: false, cost: false, activeTime: false, models: false, graph: false }]) {
    const cfg = { ...DEFAULT_BANNER_CONFIG, show: { ...DEFAULT_BANNER_CONFIG.show, ...show } };
    const a = renderBannerSvg(base, cfg, { todayKey: TODAY });
    const b = renderBannerSvg(base, { ...cfg, footerText: '' }, { todayKey: TODAY });
    const h = (s: string) => Number(s.match(/height="([\d.]+)"/)![1]);
    expect(h(a) - h(b)).toBe(23);
    expect(Number(a.match(/y="([\d.]+)"[^>]*data-testid="banner-footer"/)![1])).toBe(h(a) - 20);
  }
});
it('하단 문구도 이스케이프하고 폭에 맞게 줄인다', () => {
  const svg = renderBannerSvg(base, { ...DEFAULT_BANNER_CONFIG, footerText: '<b>&' + 'W'.repeat(55) }, { todayKey: TODAY });
  expect(svg).toContain('&lt;b&gt;&amp;');
  expect(svg).toMatch(/banner-footer"[^>]*>[^<]*…</);
});
```

기존 테스트 `'>TokenStats<'` 기대는 새 기본 문구로 바꾼다. 테스트에서 쓰는 속성 순서(`x`, `y` 먼저)는 `text()` 도우미 출력 순서를 따르므로 `data-testid`는 attrs 끝에 둔다.

- [ ] **Step 2: 테스트 FAIL 확인**
- [ ] **Step 3: 구현** (`Section`에 `inkBottom: number` 추가, `renderFullLayout`/`renderCardLayout` 끝에서 위 규칙으로 높이와 문구 계산. 함수 위 문서 주석의 "TokenStats"를 "하단 문구"로)
- [ ] **Step 4: `npx vitest run` 전체 PASS, `npm run lint` 통과**
- [ ] **Step 5: 커밋** `기능: 배너 하단 문구를 두 모양에 그리고 모델 간격·카드형 여백 조정`

### Task 3: 배너 글꼴을 Pretendard 부분 글꼴로

**Files:**
- Create: `src/server/banner/bannerFont.ts`, `src/server/banner/PRETENDARD-OFL.txt` (`node_modules/pretendard/dist/LICENSE.txt` 복사)
- Delete: `src/shared/bannerFont.ts`, `scripts/generate-banner-font.mjs`, `src/shared/banner/FIGTREE-OFL.txt`
- Modify: `src/shared/banner/theme.ts`, `src/shared/bannerSvg.ts`, `src/shared/banner/parts.ts`(주석의 Figtree → Pretendard), `src/server/http/handlers.ts`, `next.config.ts`, `package.json`/`package-lock.json` (`npm i subset-font@^2.10.0`), `README.md`(배너 글꼴 설명이 있으면 갱신)
- Test: `tests/server/bannerFont.test.ts`(새 파일), `tests/server/handlers.test.ts`, `tests/shared/banner.test.ts`

**Interfaces:**
- Produces:
  - `RenderBannerOptions.fontCss?: string` — 있으면 `<style>` 맨 앞에 그대로 넣는다. 없으면 `@font-face` 없음.
  - `bannerStyle(theme, accent, providers = [], fontCss = '')`.
  - `type BannerFontWeight = 400 | 500 | 600 | 700`
  - `collectBannerGlyphs(svg: string): Map<BannerFontWeight, string>` — 각 `<text>`의 `font-weight`(없으면 400, 가장 가까운 굵기로)별로 안쪽 글자(태그 제거, `&lt; &gt; &amp; &quot; &apos;` 되돌림)를 모아 중복 없이 정렬한 문자열. `<title>`은 제외.
  - `createBannerFontCss(loadFont: (weight: BannerFontWeight) => Promise<Buffer>, subset = subsetFont): (svg: string) => Promise<string>` — 굵기마다 `@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,…) format('woff2');font-weight:<굵기>}`를 이어 붙인다. 캐시 키 `${weight}:${glyphs}`, 값은 Promise(진행 중 공유), 최대 200개 LRU, 실패한 Promise는 캐시에서 지운다. 어떤 굵기든 실패하면 전체 `''`(로그 `console.warn` 한 줄).
  - `bannerFontCss = createBannerFontCss(<process.cwd() 기준 Pretendard 파일을 한 번 읽어 메모리에 두는 함수>)`.

- [ ] **Step 1: 실패하는 테스트 작성** (`tests/server/bannerFont.test.ts`)

```ts
it('굵기별로 쓰인 글자만 모은다', () => {
  const g = collectBannerGlyphs('<svg><title>무시</title><text font-size="9" font-weight="700">AB&amp;</text><text>가 <tspan class="fa">나</tspan></text><text font-weight="650">C</text></svg>');
  expect(g.get(700)).toBe('&ABC'); // 650 → 가장 가까운 700 (같은 거리면 큰 쪽)
  expect(g.get(400)).toBe(' 가나');
  expect(g.has(500)).toBe(false);
});
it('실제 Pretendard에서 잘라 굵기별 @font-face를 만든다', async () => {
  const css = await bannerFontCss('<svg><text font-weight="700">토큰 933M</text><text>비용</text></svg>');
  expect(css.match(/@font-face\{font-family:Pretendard;src:url\(data:font\/woff2;base64,/g)).toHaveLength(2);
  expect(css).toContain('font-weight:700}');
  expect(css).toContain('font-weight:400}');
  expect(css.length).toBeLessThan(20_000);
});
it('같은 글자 조합은 동시에 요청해도 한 번만 자른다', async () => {
  const subset = vi.fn(async () => Buffer.from('x'));
  const make = createBannerFontCss(async () => Buffer.from('f'), subset);
  await Promise.all([make('<text>가</text>'), make('<text>가</text>')]);
  expect(subset).toHaveBeenCalledTimes(1);
});
it('글꼴을 읽지 못하면 빈 문자열이다', async () => {
  const make = createBannerFontCss(async () => { throw new Error('없음'); });
  await expect(make('<text>가</text>')).resolves.toBe('');
});
```

`tests/server/handlers.test.ts`에: 배너 응답에 `@font-face{font-family:Pretendard`가 있고 SVG 길이가 80,000자 미만. `tests/shared/banner.test.ts`: Figtree 기대를 `fontCss` 없으면 `@font-face`가 없고, `{ fontCss: '@font-face{x}' }`면 `<style>@font-face{x}`로 시작하며 `font-family="Pretendard,`로 바꾼다.

- [ ] **Step 2: 테스트 FAIL 확인**
- [ ] **Step 3: 구현.** 핸들러: `const first = renderBannerSvg(...)`, `const fontCss = await bannerFontCss(first)`, `fontCss`가 있으면 같은 옵션에 `fontCss`를 더해 다시 그린다. `next.config.ts`: `serverExternalPackages`에 `'subset-font'` 추가, `outputFileTracingIncludes: { '/embed/[slug]': ['./node_modules/pretendard/dist/web/static/woff2/Pretendard-{Regular,Medium,SemiBold,Bold}.woff2', './node_modules/harfbuzzjs/dist/harfbuzz-subset.wasm'] }`. 파일 머리 주석에 글꼴 저작권과 `PRETENDARD-OFL.txt` 위치를 쓴다.
- [ ] **Step 4: `npx vitest run` 전체 PASS, `npm run lint`, `npm run build` 통과**
- [ ] **Step 5: standalone 확인.** `NEXT_STANDALONE=1 npm run build` 후 `.next/standalone/node_modules/pretendard/dist/web/static/woff2/Pretendard-Bold.woff2`와 `.next/standalone/node_modules/harfbuzzjs/dist/harfbuzz-subset.wasm` 존재 확인. QA DB(`DATABASE_PATH=/tmp/claude-1000/-home-ubuntu-TokenStats/5cdf9bc1-1074-4533-b92e-00755a2d8a87/scratchpad/qa/qa.db`)로 `cd .next/standalone && PORT=<빈 포트> node server.js`를 띄워 `curl -s localhost:<포트>/embed/<qa 슬러그>.svg | grep -c 'font-family:Pretendard'`가 1 이상, 응답 크기를 보고. 서버는 띄운 PID만 종료.
- [ ] **Step 6: 커밋** `기능: 배너 글꼴을 쓰인 글자만 자른 Pretendard로 교체`

### Task 4: 관리자 배너 생성기 — 하단 문구 입력과 서버 미리보기

**Files:**
- Create: `src/components/admin/bannerPreview.ts`
- Delete: `src/components/admin/useIconDataUri.ts`
- Modify: `src/components/admin/BannerBuilder.tsx`
- Test: `tests/components/admin.test.ts`

**Interfaces:**
- Consumes: Task 1의 `footerText`, `DEFAULT_FOOTER_TEXT`, `MAX_FOOTER_CHARS`.
- Produces: `bannerPreviewPath(slug: string, query: string, stamp: number): string` → `/embed/${encodeURIComponent(slug)}.svg?${query ? `${query}&` : ''}preview=${stamp}` (상대 주소).

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('미리보기 주소는 쿼리 뒤에 preview 값을 붙인 상대 주소다', () => {
  expect(bannerPreviewPath('my app', '', 5)).toBe('/embed/my%20app.svg?preview=5');
  expect(bannerPreviewPath('app', 'layout=card', 7)).toBe('/embed/app.svg?layout=card&preview=7');
});
it('하단 문구 입력 칸이 있고 저장값을 보여준다', () => {
  const html = builder({ footerText: '내 문구' });
  expect(html).toMatch(/하단 문구[\s\S]*<input[^>]*maxLength="60"[^>]*value="내 문구"/);
  expect(html).toContain('비우면 하단 문구를 숨깁니다');
});
```

- [ ] **Step 2: 테스트 FAIL 확인**
- [ ] **Step 3: 구현.** 하단 문구 `<input type="text">`(표시 항목 위, `col-span-2`, `placeholder={DEFAULT_FOOTER_TEXT}`, `maxLength={MAX_FOOTER_CHARS}`, 변경 시 `update('footerText', value)` — 저장·쿼리 시 정규화되므로 입력 중에는 자르지 않는다) 아래에 안내 `비우면 하단 문구를 숨깁니다`. 미리보기: `summary` 요청, `renderBannerSvg`, `useIconDataUri`, `projectIconUrl` 사용을 지우고, `query`·`project.slug`·`project.iconUpdatedAt`·`savedConfig`가 바뀔 때 300ms 뒤 `setPreviewSrc(bannerPreviewPath(slug, query, Date.now()))`(정리 함수에서 타이머 해제). 처음(값 없음)은 `미리보기 불러오는 중…`, `<img onError>`면 `미리보기를 불러오지 못했습니다`.
- [ ] **Step 4: `npx vitest run` 전체 PASS, `npm run lint`, `npm run build` 통과**
- [ ] **Step 5: 커밋** `기능: 배너 생성기에 하단 문구 입력을 넣고 미리보기를 서버 배너로 교체`

### Task 5: 스크롤바 통일과 스크롤 잠금 중 스크롤바 유지

**Files:**
- Modify: `src/app/globals.css` (`html` 규칙과 기존 `html body[data-scroll-locked]` 규칙 근처)

- [ ] **Step 1: 구현.**
  - `html body[data-scroll-locked]`에 `overflow: visible !important;`를 더하고 주석에 이유(잠금 라이브러리가 body를 `overflow: hidden`으로 바꿔 페이지 스크롤바가 사라졌다 생긴다. 스크롤은 라이브러리가 휠·터치 이벤트로 막는다)를 쓴다.
  - 표준 속성: `html { scrollbar-color: #272b33 transparent; }`, `* { scrollbar-width: thin; }`.
  - `@supports not (scrollbar-color: auto)` 안에 `::-webkit-scrollbar { width: 10px; height: 10px }`, `::-webkit-scrollbar-track { background: transparent }`, `::-webkit-scrollbar-thumb { background: #272b33; border-radius: 999px; border: 3px solid transparent; background-clip: padding-box }`, `::-webkit-scrollbar-thumb:hover { background-color: #3a3f49 }`.
- [ ] **Step 2: `npm run build` 통과**
- [ ] **Step 3: 커밋** `수정: 스크롤바 모양을 통일하고 선택 상자를 열어도 페이지 스크롤바가 사라지지 않게`

(브라우저 확인은 컨트롤러가 사용자 브라우저에서 한다: `/admin?tab=banner`에서 Select를 열고 닫을 때 스크롤바가 그대로인지, 열려 있을 때 휠로 페이지가 움직이지 않는지.)

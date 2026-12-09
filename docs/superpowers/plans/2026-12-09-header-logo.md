# 헤더 로고 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 머리글 제목 앞 그라데이션 사각형을 3×3 브랜드 마크로 교체한다.

**Architecture:** `BrandMark` 컴포넌트가 브랜드 파일과 같은 좌표의 인라인 SVG를 그리고, 블록 색은 `light-dark()`로 테마를 따른다. `SiteHeader`는 기존 `<span>` 대신 이 컴포넌트를 쓴다.

**Tech Stack:** Next.js, React, Tailwind, vitest + `react-dom/server`

**Spec:** `docs/superpowers/specs/2026-12-09-header-logo-design.md`

## Global Constraints

- 마크 좌표·색은 `docs/brand/mark-light.svg`, `docs/brand/mark-dark.svg`와 동일 (viewBox `0 0 96 96`, 블록 28×28, 간격 34, rx 7).
- 마크는 `aria-hidden="true"`, 크기 약 18px. "TokenStats" 텍스트는 그대로 둔다.

## Review Focus

- 테마 토글: `light-dark()`는 html `color-scheme`에 의존 — 라이트/다크 전환 시 마크 색이 즉시 바뀌는지 브라우저로 확인.
- `fill` 속성(presentation attribute)은 `light-dark()`를 지원하지 않으므로 `style={{ fill }}`로 넣어야 한다 — 테스트로 고정.

---

### Task 1: BrandMark 컴포넌트와 머리글 적용

**Files:**
- Create: `src/components/BrandMark.tsx`
- Modify: `src/components/SiteHeader.tsx:22-25`
- Test: `tests/components/navigation.test.ts`

**Interfaces:**
- Produces: `export function BrandMark({ className }: { className?: string }): JSX.Element`

- [ ] **Step 1: 실패하는 테스트 작성** (`navigation.test.ts`의 머리글 describe에 추가)

```ts
it('머리글 제목 앞에 3×3 브랜드 마크를 둔다', () => {
  const html = renderToStaticMarkup(createElement(SiteHeader));

  expect(html).toMatch(/<svg[^>]*data-slot="brand-mark"[^>]*aria-hidden="true"/);
  expect(html.match(/<rect /g)).toHaveLength(9);
  expect(html).toContain('fill:light-dark(#2f7bff, #3b8bff)');
  expect(html).toContain('fill:light-dark(#cfe0ff, #0c2650)');
  expect(html).not.toContain('bg-linear-135');
});
```

- [ ] **Step 2: 실패 확인** — `npx vitest run tests/components/navigation.test.ts` → 새 테스트 FAIL

- [ ] **Step 3: `BrandMark` 구현** — 9개 블록을 (x, y, 라이트색, 다크색) 배열로 두고 `rect`마다 `style={{ fill: \`light-dark(${light}, ${dark})\` }}`. 색 순서(행 우선): `[#2f7bff/#3b8bff, #1a56d6/#9cc8ff, #2f7bff/#3b8bff, #cfe0ff/#0c2650, #2f7bff/#3b8bff, #cfe0ff/#0c2650, #cfe0ff/#0c2650, #5f9bff/#1a62d4, #cfe0ff/#0c2650]`. `<svg viewBox="0 0 96 96" data-slot="brand-mark" aria-hidden="true" focusable="false">`.

- [ ] **Step 4: `SiteHeader`의 `<span ... bg-linear-135 ...>`를 `<BrandMark className="size-[18px] shrink-0" />`로 교체**

- [ ] **Step 5: 검증** — `npx vitest run` 전부 PASS, `npm run lint` 오류 없음

- [ ] **Step 6: 커밋**

```bash
git add src/components/BrandMark.tsx src/components/SiteHeader.tsx tests/components/navigation.test.ts docs/superpowers
git commit -m "feat: 머리글에 TokenStats 브랜드 마크 적용"
```

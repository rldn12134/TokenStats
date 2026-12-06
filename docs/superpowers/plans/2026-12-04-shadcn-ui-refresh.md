# shadcn/ui UI 개선 구현 계획

> **에이전트 작업자용:** 필수 하위 스킬: 이 계획은 `superpowers:subagent-driven-development`(권장) 또는 `superpowers:executing-plans`로 작업 단위별 구현한다. 진행 추적에는 체크박스(`- [ ]`) 문법을 사용한다.

**목표:** 기존 동작을 유지하면서 TokenStats를 shadcn/ui 스타일 로컬 기본 컴포넌트 기반으로 개선한다.

**구조:** `src/components/ui` 아래에 집중된 UI 기본 컴포넌트와 공용 `cn()` 헬퍼를 추가한 뒤 기존 페이지/컴포넌트가 이를 사용하도록 이전한다. 데이터 fetching과 클라이언트/서버 경계는 변경하지 않는다.

**기술 스택:** Next.js 16, React 19, Tailwind CSS 4, TypeScript, shadcn/ui 스타일 로컬 컴포넌트, Radix Select.

**설계 문서:** `docs/superpowers/specs/2026-12-04-shadcn-ui-refresh-design.md`

## 전체 제약

- 기존 스택: Next.js 16, React 19, Tailwind CSS 4, TypeScript strict mode.
- 사용자에게 보이는 한국어 문구와 라우트는 유지한다.
- `npm test`와 `npm run lint`가 계속 통과해야 한다.
- 이미 서버 컴포넌트인 곳은 서버 컴포넌트로 유지하고, 기존 클라이언트 컴포넌트만 클라이언트로 둔다.
- 차트, 히트맵, API, 인증, 동기화 로직의 광범위한 재작성은 피한다.

## 리뷰 중점

- 클라이언트 선택 컨트롤은 기존과 같은 값으로 같은 `onChange` 핸들러를 호출해야 한다. 작업 2의 코드 검토와 타입 체크로 확인한다.
- 비활성 버튼은 계속 시각적으로 비활성화되어 보이고 상호작용되지 않아야 한다. 작업 1의 UI 컴포넌트 테스트로 확인한다.
- 열이 많은 테이블은 계속 가로 스크롤 가능해야 한다. 작업 3의 이전 확인으로 점검한다.
- 오류/빈 상태는 같은 한국어 문구로 계속 보여야 한다. 작업 3의 이전 확인으로 점검한다.
- 파일이 이미 클라이언트에서 실행되는 경우가 아니라면 서버 컴포넌트가 클라이언트 전용 기본 컴포넌트를 import하면 안 된다. 작업 3의 `npm run lint`로 확인한다.

---

### 작업 1: shadcn 스타일 UI 기본 컴포넌트 추가

**파일:**
- 생성: `src/lib/utils.ts`
- 생성: `src/components/ui/button.tsx`
- 생성: `src/components/ui/card.tsx`
- 생성: `src/components/ui/input.tsx`
- 생성: `src/components/ui/badge.tsx`
- 생성: `src/components/ui/table.tsx`
- 테스트: `tests/components/ui.test.ts`
- 수정: `package.json`

**인터페이스:**
- 제공: `cn(...inputs: ClassValue[]): string`
- 제공: `Button`, `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Input`, `Badge`, `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableHead`, `TableRow`, `TableCell`, `TableCaption`

- [ ] **1단계: 실패하는 UI 기본 컴포넌트 테스트 작성**
  - `Button`, `Card`, `CardTitle`, `CardContent`, `Input`, `Badge`를 import하고 예상 `data-slot`, 변형, 비활성 상태, 사용자 클래스 출력을 검증하는 React 서버 렌더 테스트를 `tests/components/ui.test.ts`에 추가한다.
- [ ] **2단계: 테스트가 실패하는지 실행해 확인**
  - Run: `npm test -- tests/components/ui.test.ts`
  - 예상: `src/components/ui/*` 모듈이 없어서 실패한다.
- [ ] **3단계: 로컬 shadcn 스타일 기본 컴포넌트 구현**
  - `class-variance-authority`, `clsx`, `tailwind-merge` 의존성을 추가한다.
  - 위 파일들을 타입이 지정된 React 컴포넌트와 `data-slot` 속성으로 구현한다.
- [ ] **4단계: 테스트가 통과하는지 실행해 확인**
  - Run: `npm test -- tests/components/ui.test.ts`
  - 예상: 통과한다.

### 작업 2: Select 기본 컴포넌트와 전역 테마 개선

**파일:**
- 생성: `src/components/ui/select.tsx`
- 수정: `src/app/globals.css`
- 테스트: `tests/components/ui.test.ts`
- 수정: `package.json`

**인터페이스:**
- 사용: 작업 1의 `cn()`.
- 제공: `Select`, `SelectGroup`, `SelectValue`, `SelectTrigger`, `SelectContent`, `SelectLabel`, `SelectItem`, `SelectSeparator`.

- [ ] **1단계: Select export에 대한 실패 테스트 확장**
  - 서버 렌더링 시 `SelectTrigger`가 `data-slot="select-trigger"`를 가진 버튼형 트리거를 렌더링하는지 검증한다.
- [ ] **2단계: 테스트가 실패하는지 실행해 확인**
  - Run: `npm test -- tests/components/ui.test.ts`
  - 예상: Select 컴포넌트가 없어서 실패한다.
- [ ] **3단계: Select와 테마 토큰 구현**
  - `@radix-ui/react-select`, `lucide-react` 의존성을 추가한다.
  - `src/components/ui/select.tsx`에 shadcn 스타일 Select를 구현한다.
  - 기존 alias(`canvas`, `panel`, `edge`, `ink`, `dim`, `brand`)를 유지하면서 `src/app/globals.css`에 shadcn 호환 색상을 추가한다.
- [ ] **4단계: 테스트가 통과하는지 실행해 확인**
  - Run: `npm test -- tests/components/ui.test.ts`
  - 예상: 통과한다.

### 작업 3: 앱 화면을 UI 기본 컴포넌트로 이전

**파일:**
- 수정: `src/app/layout.tsx`
- 수정: `src/app/page.tsx`
- 수정: `src/components/LoginForm.tsx`
- 수정: `src/components/ProjectDetailView.tsx`
- 수정: `src/components/admin/AdminDashboard.tsx`
- 수정: `src/components/admin/SyncStatusPanel.tsx`
- 수정: `src/components/admin/ProjectGroupManager.tsx`
- 수정: `src/components/admin/BannerBuilder.tsx`

**인터페이스:**
- 사용: 작업 1과 2의 UI 기본 컴포넌트.
- 제공: 기존과 같은 공개 라우트와 컴포넌트 props.

- [ ] **1단계: 이전 전 기준 타입/테스트 확인 실행**
  - Run: `npm test && npm run lint`
  - 예상: 통과한다.
- [ ] **2단계: 반복되는 Tailwind 외형을 기본 컴포넌트로 교체**
  - 패널/통계 블록에는 `Card`, 동작에는 `Button`, 텍스트/비밀번호/검색 컨트롤에는 `Input`, 작은 상태 칩에는 `Badge`, 표 데이터에는 `Table`, 일관성을 높일 수 있는 사용자 지정 선택 컨트롤에는 `Select`를 사용한다.
- [ ] **3단계: 동작과 타입 확인**
  - Run: `npm test && npm run lint`
  - 예상: 통과한다.
- [ ] **4단계: 프로덕션 번들 빌드**
  - Run: `npm run build`
  - 예상: 통과한다.

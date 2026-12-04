# shadcn/ui UI 개선 설계

## 의도와 이유

TokenStats의 현재 UI는 Tailwind 유틸리티만으로 구성되어 있어 카드, 버튼, 입력, 테이블, 선택 컨트롤이 화면마다 반복되고 다소 기본적인 느낌을 준다. 사용자는 UI가 마음에 들지 않아 UI 라이브러리 기반으로 바꾸고 싶다고 했고, 현재 Next.js + Tailwind 구조를 유지하기 위해 shadcn/ui 방향을 선택했다.

## 목표

- shadcn/ui 방식의 로컬 UI 컴포넌트를 도입한다.
- 공개 프로젝트 목록, 프로젝트 상세 통계, 로그인, 관리자 화면의 주요 표면을 새 컴포넌트로 교체한다.
- 기존 데이터 흐름, API, URL, 한국어 문구, 동작은 유지한다.
- 대시보드답게 어두운 배경, 명확한 카드 계층, 접근 가능한 포커스 상태를 제공한다.

## 하지 않을 일

- 차트와 히트맵의 렌더링 로직을 다시 작성하지 않는다.
- 데이터 모델, API, 인증 방식, 동기화 동작은 변경하지 않는다.
- 전체 디자인 시스템 패키지를 외부에서 런타임으로 가져오지 않는다. shadcn/ui 방식처럼 필요한 컴포넌트 코드를 프로젝트 안에 둔다.

## 피해야 할 일

- MUI/AntD처럼 라이브러리 기본 외형이 강하게 남는 UI로 바꾸지 않는다.
- 모든 것을 한 번에 재설계하느라 동작 회귀를 만들지 않는다.
- 카드마다 같은 장식만 반복하는 일반적인 SaaS 템플릿 느낌을 강화하지 않는다.

## 제약

- 기존 스택: Next.js 16, React 19, Tailwind CSS 4, TypeScript strict mode.
- 사용자에게 보이는 한국어 문구와 라우트는 유지한다.
- `npm test`와 `npm run lint`가 계속 통과해야 한다.
- 이미 서버 컴포넌트인 곳은 서버 컴포넌트로 유지하고, 기존 클라이언트 컴포넌트만 클라이언트로 둔다.

## 검토한 접근

1. **shadcn/ui 방식의 로컬 컴포넌트** — 선택한 방향. 기존 Tailwind 구성과 잘 맞고, 시각적 제어권을 유지하며, 무거운 런타임 디자인 시스템 의존성을 피할 수 있다.
2. **Mantine** — 컴포넌트 범위는 넓지만 별도 스타일링 모델과 더 큰 마이그레이션 범위를 가져온다.
3. **MUI** — 안정적이고 완성도가 높지만, 현재의 어두운 통계 대시보드 정체성에 비해 시각적 색이 강하다.
4. **DaisyUI** — 가볍지만, 가치가 주로 사전 정의 테마에서 나오므로 세밀한 맞춤 대시보드에는 덜 맞다.

## 구현 결정

- Add local `src/components/ui/*` primitives inspired by shadcn/ui: button, card, input, badge, table, select.
- Add `src/lib/utils.ts` with `cn()` for class composition.
- Use Radix Select for accessible custom select controls; use native inputs/checkboxes where replacing them would add cost without enough value.
- Keep the existing green accent but move the palette toward a deeper observability dashboard: darker background, subtler borders, clearer card elevation.

## 구현자가 조정할 수 있는 부분

- Exact class names and component variants may be adjusted to match Tailwind 4 and the existing theme aliases.
- If a UI replacement risks behavior regression, prefer preserving behavior over maximizing component coverage.

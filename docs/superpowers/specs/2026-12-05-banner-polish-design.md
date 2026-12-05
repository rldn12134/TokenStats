# 배너 다듬기: 하단 문구, 여백, Pretendard, 스크롤바 (짧은 설계)

`2026-12-05-banner-redesign-design.md`(PR #3)에 이어지는 수정이다. 사용자가 배너를 보고 요청한 것을 정리한다.

## 요청과 결정

1. **하단 문구 직접 입력** (전체형과 카드형 모두, 사용자 결정)
   - 설정 `footerText: string`을 추가한다. 기본값 `TokenStats (Made By. rldn12134)`. 빈 문자열이면 하단 문구를 그리지 않고 그만큼 높이를 줄인다.
   - 쿼리 `footer=<문구>`(빈 값 `footer=`이면 제거). 앞뒤 공백을 지우고 최대 60자(넘으면 자른다). 제어 문자는 기존 `escapeXml`처럼 지운다.
   - 관리자 배너 생성기에 "하단 문구" 입력 칸(기본값 표시, 비우면 숨김 안내)을 둔다. `bannerConfigToQuery`는 기본값과 다를 때만 `footer=`를 쓴다.
   - 전체형: 오른쪽 아래, 지금 위치. 카드형: 오른쪽 아래에 같은 크기(9.5px, 흐린 글자색)로 둔다.
2. **전체형 하단 문구 여백**: 문구의 아래 여백이 패널 좌우 여백(22px)과 같게 보이도록, 잔디 마지막 줄과 문구 사이, 문구와 패널 아래 끝 사이를 맞춘다(구현자 판단, 목표는 "위 간격 = 아래 간격 = 좌우 여백 느낌").
3. **전체형 사용 모델 간격**: 행 간격 36px → 44px(내 결정).
4. **카드형 상하 여백**: 위쪽 여백(패널 위 끝 → 대표 이미지 위)과 아래쪽 여백(마지막 글자 줄 아래 → 패널 아래 끝)이 같아 보이게 맞춘다. 하단 문구가 생기므로 그 문구까지 포함해 맞춘다.
5. **배너 글꼴을 Pretendard로** (사용자 선택: 쓰인 글자만 잘라 넣기)
   - `pretendard` 패키지의 정적 woff2(`dist/web/static/woff2/Pretendard-{Regular,Medium,SemiBold,Bold}.woff2`)에서, 그 배너에 실제로 쓰인 글자만 잘라 woff2로 만들어 `@font-face`에 `data:`로 넣는다. 라이브러리 `subset-font`(BSD-3-Clause)를 추가한다.
   - 배너에서 쓰는 굵기만 넣는다(현재 배너가 쓰는 `font-weight` 값을 확인해 가장 가까운 정적 굵기로 묶는다. 최대 4개).
   - 잘라낸 결과는 `굵기 + 글자 집합` 키로 메모리 캐시한다(최대 200개, 오래 쓰지 않은 것부터 버림).
   - Figtree 포함(`bannerFont.ts`)은 없애고 글꼴 이름은 `Pretendard`가 먼저다. 생성 스크립트와 OFL 파일도 Pretendard 기준으로 바꾼다(Pretendard도 OFL).
   - 그리기 함수(`renderBannerSvg`)는 계속 동기 함수로 두고, 글꼴 CSS는 옵션 `fontCss?: string`으로 받는다. 서버 임베드 핸들러가 먼저 SVG에 쓰일 글자를 모은 뒤(그리기 결과의 텍스트) 잘라 넣는다. 구현 방법: 한 번 그려 글자를 모으고 → 글꼴을 만들고 → `fontCss`를 넣어 다시 그린다.
   - 관리자 미리보기: 브라우저에서는 잘라내기를 하지 않는다. 미리보기용으로 서버 API `GET /api/admin/banner-font?text=…&weights=…`(관리자 전용)를 두거나, 미리보기를 서버가 그린 SVG(`/embed/<slug>.svg?…` 쿼리)로 바꾼다. **내 결정: 미리보기 `<img>`가 저장 전 설정을 쿼리로 담아 `/embed/<slug>.svg?<쿼리>&preview=<시각>`을 직접 불러온다.** 실제 임베드와 완전히 같고 브라우저 쪽 그리기·이미지 변환 코드(`useIconDataUri`)를 없앨 수 있다. 설정을 바꿀 때마다 요청이 가므로 300ms 지연(debounce)을 둔다.
   - 실패(글꼴 파일 없음, 잘라내기 오류)하면 `fontCss` 없이 그린다(시스템 글꼴). 배너 요청은 실패하지 않는다.
   - 배너 크기 목표: 보통 배너 80KB 이하(측정해서 보고).
6. **배너 생성기의 Select 스크롤바 깜빡임** (사이트 전체 적용)
   - 원인: Radix의 스크롤 잠금이 `body`에 `overflow: hidden`을 걸어 스크롤바가 사라졌다 돌아온다(`html { scrollbar-gutter: stable }`로 자리는 남지만 막대가 사라진다).
   - 해결: 잠금 중에도 스크롤바를 그대로 보이게 둔다(`html body[data-scroll-locked] { overflow: visible !important }` 등. 스크롤 자체는 잠금 라이브러리가 휠·터치 이벤트로 막는다). 동작을 브라우저에서 확인한다.
   - 스크롤바 스타일을 통일한다: `scrollbar-width: thin; scrollbar-color: <막대> <바탕>`(Firefox·최신 Chromium)과 `::-webkit-scrollbar` 규칙(Safari·구형 Chromium). 막대 `#272b33`(강한 선), 마우스 올림 `#3a3f49`, 바탕 투명. 페이지와 Select 목록, 가로 스크롤 영역 모두 같은 스타일.

## 하지 않을 일

- 배너 레이아웃 구조는 바꾸지 않는다(위 여백·간격만).
- 사이트 글꼴(Figtree + Pretendard)은 그대로다.

## 검증

- 테스트: 하단 문구 기본값·쿼리·빈 값 제거·길이 제한·이스케이프, 두 모양에 문구 표시/숨김과 높이 변화, 모델 행 간격 44px, 글꼴 잘라내기(쓰인 글자만 들어감, 캐시, 실패 시 글꼴 없이 200), 미리보기 주소 생성.
- `npm test`, `npm run lint`, `npm run build`, standalone 빌드에 Pretendard 파일과 `subset-font`(wasm 포함)가 들어가는지 확인.
- 브라우저: GitHub 어두운·밝은 배경에서 두 모양, 글꼴이 Pretendard로 보이는지, 여백, 관리자 Select를 열 때 스크롤바가 그대로인지.

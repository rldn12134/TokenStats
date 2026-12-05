# 공개 세부 페이지의 표시 항목 고르기 (짧은 설계)

## 의도와 이유

지금은 프로젝트의 `세부 정보 공개` 스위치(`is_public`) 하나로 세부 페이지 전체를 공개하거나 감춘다. 사용자는 관리자 화면에서 프로젝트마다 세부 페이지에 보여줄 데이터를 고르고 싶어 한다. 고르지 않은 데이터는 화면에서 숨기는 것으로 끝내지 않고 **서버 응답에서부터 빼서** 공개되지 않게 해야 한다(사용자 요구).

## 목표

- 관리자가 프로젝트마다 공개할 데이터 종류를 켜고 끈다(사용자 선택: 패널 단위가 아니라 데이터 종류 단위).
- 꺼진 데이터는 관리자가 아닌 사람이 받는 응답에서 키 자체가 빠진다. 대상 응답은 다음과 같다.
  - `/p/[slug]` 서버 렌더링 (클라이언트 컴포넌트로 넘기는 `initial`, `initialDay`)
  - `GET /api/projects/[slug]`
  - `GET /api/projects/[slug]/days/[date]`
- 세부 페이지는 받은 데이터만 그린다. 값이 없는 패널, 칸, 열은 화면에서 사라진다("비공개" 표시를 남기지 않는다).

## 하지 않을 일과 피할 일

- 홈 카드(`/`)와 배너(`/embed/[slug]`)에는 적용하지 않는다(사용자 선택: 세부 페이지만). 두 곳이 같은 데이터 일부(비용, 모델, 일별 토큰 등)를 계속 공개한다는 점은 사용자에게 알렸다.
- 관리자 세션에서는 설정과 관계없이 지금처럼 모든 데이터를 보여준다.
- 총 토큰 수, 프로젝트 이름, 슬러그, 대표 이미지, 공개 여부, 마지막 동기화 시각은 항상 공개한다(설정 대상 아님).
- 피할 일: 화면에서만 숨기고 응답에는 남기는 것. 가리는 규칙이 여러 곳에 흩어져 하나를 빠뜨리는 것. 기존 프로젝트의 동작이 배포만으로 바뀌는 것.

## 접근 (사용자 선택: A)

- **A. JSON 칸 하나 + 응답 만들 때 허용 항목만 담기 (선택)**: `banner_config`과 같은 방식으로 저장하고 정규화한다. 가리는 일은 저장소 계층 한 곳에서 한다.
- B. 항목마다 행을 두는 별도 테이블: 이 앱은 항목별로 조회할 일이 없어서 조인과 마이그레이션 코드만 늘어난다.
- C. 공개용 타입을 따로 정의: 타입으로는 가장 엄격하지만 화면 코드가 둘로 갈라진다. A에 "꺼진 키가 JSON에 없음" 테스트를 더하면 같은 안전성을 얻는다.

## 항목과 가리는 범위 (사용자 확인)

| 키 | 이름 | 끄면 응답에서 빠지는 것 | 화면에서 사라지는 것 |
|---|---|---|---|
| `cost` | 비용 | `costUsd`, `unpricedTokens`, `periodTotals[*].costUsd`, `daily[*].costUsd`, `trend[*].costUsd`, 세션 `costUsd`, 하루 상세 `costUsd`·`unpricedTokens` | 상단 비용 칸, 하루 상세 비용, 세션 비용 열, 화폐 선택 |
| `activeTime` | 활동 시간 | `activeTimeMs`, 세션 `activeTimeMs` | 상단 활성 시간 칸, 세션 활성 시간 열 |
| `models` | 모델 | `models`, `modelTrend`, 세션 `models`, 하루 상세 `models` | 모델 추이, 모델 순위, 하루 상세 모델, 세션 모델 열 |
| `clients` | 클라이언트 | `clients`, 세션 `client`, 하루 상세 `clients` | 클라이언트 순위, 하루 상세 클라이언트, 세션 클라이언트 열 |
| `tokenComponents` | 토큰 구성 | `tokenComponents`(상세와 하루 상세) | 토큰 구성 패널, 하루 상세의 구성 |
| `daily` | 일별 활동 | `daily`, `trend`, `modelTrend`. 날짜별 API는 공개 요청을 거절한다 | 활동 잔디, 상단 활동일 칸, 하루 상세 패널 전체, 모델 추이 |
| `sessions` | 세션 목록 | `recentSessions`, 하루 상세 `sessions`·`messageCount` | 최근 세션, 하루 상세의 세션 표와 메시지 수 |

- 모델 추이(`modelTrend`)는 날짜별 모델 데이터라서 `models`와 `daily`가 **둘 다** 켜져 있어야 나간다.
- 하루 상세는 `daily`가 꺼지면 통째로 막힌다. `daily`가 켜져 있으면 나머지 항목 설정에 따라 일부 키만 빠진다.
- 기존의 관리자 전용 필드(세션 `folderLabel`, `deviceId`, 상세 `folders`)는 지금처럼 공개 응답에서 항상 빠진다. 같은 가리기 함수 안으로 옮긴다. 지금은 빈 문자열로 바꿔 보내지만 앞으로는 키 자체를 뺀다.
- 세션 `sessionId`도 공개 응답에서 항상 뺀다(사용자 결정). 화면에서는 React key로만 쓰므로 공개 화면의 세션 행은 다른 key(목록 순서 등)를 쓴다. `deviceId`와 `client`가 빠지면 기존 key 조합이 겹치기 때문이다.

## 정해진 부분

- **저장**: `project_groups.detail_visibility TEXT NOT NULL DEFAULT '{}'`. 새 칸이므로 기존 DB 파일에도 칸을 더하는 마이그레이션이 필요하다(`CREATE TABLE IF NOT EXISTS`만으로는 칸이 생기지 않는다).
- **정규화**: `src/shared/detailVisibility.ts`에 항목 목록, 한글 이름, 기본값, `normalizeDetailVisibility(input)`을 둔다. 형태는 `Record<DetailSection, boolean>`이고 기본값은 모두 `true`다. 알 수 없는 키와 boolean이 아닌 값은 무시하고, 빠진 키는 `true`로 채운다. 그래서 기존 프로젝트와 새 프로젝트는 처음에 모두 켜진 상태이고, 배포해도 동작이 바뀌지 않는다.
- **API**: `ProjectGroupInfo`에 `detailVisibility`를 더한다. 관리자 생성(`POST /api/admin/projects`)과 수정(`PATCH /api/admin/projects/[slug]`)은 `detailVisibility`를 받는다. 수정 요청에 이 값이 없으면 기존 값을 유지한다.
- **가리는 곳**: `getProjectDetail`과 `getDayDetail`이 `includeAdminFields`가 거짓일 때 공개 설정에 따라 키를 뺀다. 꺼진 항목은 가능한 한 계산도 하지 않는다. 날짜별 API(`handleGetProjectDayApi`)는 관리자가 아니고 `daily`가 꺼져 있으면 `403 { error: 'hidden' }`을 돌려준다. `/p/[slug]` 페이지는 이때 `getDayDetail`을 부르지 않는다.
- **타입**: `ProjectDetail`, `DayDetail`, `SessionSummary`에서 가릴 수 있는 필드(`SessionSummary`의 `deviceId`, `sessionId`, `folderLabel` 포함)는 선택 필드(`?`)로 바꾼다. `DailyPoint.costUsd`와 `PeriodTotals.costUsd`도 마찬가지다. 홈 카드와 배너가 쓰는 `ProjectSummary` 생성 경로(`buildSummary`)는 그대로 두므로 두 곳의 출력은 바뀌지 않는다.
- **화면**: `ProjectDetailView`, `ProjectHero`, `DayBreakdownPanel`, `SessionTable`은 값이 없으면(`undefined`) 해당 패널, 칸, 열을 그리지 않는다. 비용이 없으면 화폐 선택도 숨긴다. 칸이 빠졌을 때 상단 수치 줄이 어색하게 비지 않도록 남은 칸 수에 맞춰 열 수를 정한다.
- **관리자 화면**: `ProjectEditorTab`의 `세부 정보 공개` 스위치 아래에 항목별 스위치 7개를 둔다. 공개가 꺼져 있으면 비활성으로 보이지만 값은 그대로 유지하고 저장한다. `EditorForm`, `formFor`, `sameForm`, `resyncEditorForm`에 `detailVisibility`를 더한다.

```
[●] 세부 정보 공개
    공개 항목: [●]비용 [●]활동 시간 [●]모델 [●]클라이언트
               [●]토큰 구성 [●]일별 활동 [●]세션 목록
```

- **테스트**: 항목마다 끄고 공개 응답(상세, 하루 상세)을 `JSON.stringify`했을 때 해당 키가 없는지 확인한다. 모든 항목이 켜져 있어도 공개 세션에 `sessionId`·`deviceId`·`folderLabel` 키가 없는지, 관리자 응답에는 모든 키가 있는지, 정규화 기본값과 잘못된 입력을 어떻게 다루는지, 날짜별 API 403, 기존 DB에 칸을 더하는 마이그레이션도 확인한다.

## 구현하는 사람에게 맡기는 부분

- 마이그레이션 구현 방식(`PRAGMA table_info` 확인 뒤 `ALTER TABLE` 등)
- 꺼진 항목을 계산 단계에서 건너뛸지, 만든 뒤에 지울지에 대한 세부 구조. 최종 응답에 키가 없기만 하면 된다.
- 항목별 스위치의 정확한 배치와 문구

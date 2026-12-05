# TokenStats

[token-monitor](https://github.com/Javis603/token-monitor) Hub 데이터를 바탕으로, 프로젝트별 AI 토큰
사용량을 임베드용 배너와 통계 페이지로 보여주는 서비스입니다.

token-monitor는 여러 기기의 사용량을 Hub 한 곳에 모읍니다. TokenStats는 그 Hub에서 데이터를 가져와
폴더별 기록을 SQLite에 쌓고, **여러 폴더를 하나의 프로젝트로 묶어** 프로젝트마다 커스텀 가능한
**SVG 배너**와 (선택적으로 공개하는) **세부 정보 페이지**를 제공합니다.

```md
[![TokenStats 토큰 사용량](https://stats.example.com/embed/tokenstats.svg)](https://stats.example.com/p/tokenstats)
```

## 주요 기능

- **프로젝트 묶기** – token-monitor는 작업 폴더 이름별로 프로젝트를 따로 집계합니다 (대소문자는 구분하지
  않으므로 `App`과 `app`은 이미 같은 폴더입니다). `/admin`에서 이름이 다른 폴더(`my-app`, `my-app-old` 등)를
  하나의 프로젝트로 묶을 수 있고, 묶기 전 과거 기록까지 함께 합산됩니다. 한 폴더는 한 프로젝트에만 속할 수 있습니다.
- **배너** (`/embed/<slug>.svg`) – 총 토큰, 비용, 활성 시간, 사용 모델, 모델 순위, 모델별 토큰,
  GitHub 잔디 형태의 활동 그래프를 보여줍니다. 각 항목은 표시/숨김을 설정할 수 있습니다.
  배너는 프로젝트가 비공개여도 항상 임베드할 수 있습니다.
- **세부 정보 페이지** (`/p/<slug>`) – 기간 탭, 화폐 선택, 활동 그래프, 일별 추이, 모델·클라이언트별 사용량,
  토큰 구성(입력/출력/캐시), 최근 세션을 보여줍니다. 기본은 **비공개**이며, 공개로 설정한 프로젝트만
  인증하지 않은 사용자도 볼 수 있습니다. 원본 폴더 이름은 관리자에게만 보입니다.
- **관리자** (`/admin`) – 비밀번호 로그인, Hub 동기화 상태와 "지금 동기화", 프로젝트 관리,
  Markdown/HTML 코드를 복사할 수 있는 실시간 배너 생성기.

## 빠른 시작

```bash
cp .env.example .env.local   # 값을 채워 주세요
npm install
npm run build
npm start                    # http://localhost:3000
```

Docker로 실행할 수도 있습니다.

```bash
ADMIN_PASSWORD=change-me HUB_URL=http://hub-host:17321 HUB_SECRET=... docker compose up -d
```

`main`에 push될 때마다 GitHub Actions가 검사(lint·test)를 거친 `linux/amd64` 이미지를 GHCR에 올리고,
패치 버전을 하나 올린 `vX.Y.Z` 태그와 GitHub Release를 만듭니다. 메이저·마이너 버전을 올리려면
`package.json`의 `version`을 바꾸세요. 빌드하지 않고 바로 받아 쓸 수도 있습니다.

```bash
docker pull ghcr.io/rldn12134/tokenstats:latest   # 또는 :0.1.3, :0.1
```

`docker-compose.yml`에서 `build: .` 대신 `image: ghcr.io/rldn12134/tokenstats:latest`를 쓰면 됩니다.

그다음 `/admin`에 로그인하고, 첫 동기화가 끝나면(또는 **지금 동기화**를 누르면) 같은 프로젝트에 속하는
폴더를 선택해 프로젝트를 만드세요.

### 환경 변수

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `HUB_URL` | – | token-monitor Hub 주소 (예: `http://127.0.0.1:17321`). 비워 두면 동기화하지 않습니다. |
| `HUB_SECRET` | – | Hub의 `TOKEN_MONITOR_SECRET`. Bearer 토큰으로 전송됩니다. |
| `HUB_POLL_INTERVAL_MS` | `60000` | 주기적으로 Hub를 확인하는 간격. Hub의 실시간 스트림도 함께 사용합니다. |
| `ADMIN_PASSWORD` | – | `/admin` 비밀번호. 비워 두면 관리자 기능을 쓸 수 없습니다. |
| `SESSION_SECRET` | 자동 생성 | 관리자 쿠키 서명용 시크릿. 비워 두면 비밀번호에서 만들어지므로, 비밀번호를 바꾸면 모두 로그아웃됩니다. |
| `DATABASE_PATH` | `./data/tokenstats.db` | SQLite 파일 경로. |
| `STATS_TIMEZONE` | 시스템 시간대 | "오늘", "최근 30일", 활동 그래프의 기준 시간대. |
| `PUBLIC_BASE_URL` | 요청 주소 | 임베드 코드에 들어갈 기본 주소. |

## 배너 옵션

프로젝트마다 배너 기본값을 저장할 수 있습니다 (배너 생성기에서 설정 후 **기본값으로 저장**).
저장된 값은 임베드마다 URL 쿼리로 덮어쓸 수 있습니다.

| 파라미터 | 값 | 기본값 |
| --- | --- | --- |
| `theme` | `dark`, `light`, `auto` (보는 사람의 시스템 테마를 따름) | `dark` |
| `layout` | `full` (전체형), `card` (카드형) | `full` |
| `models` | 모델 앞 표시: `icon` (제공사 로고), `color` (색 점) | `icon` |
| `accent` | `blue`, `sky`, `teal`, `green`, `lime`, `yellow`, `orange`, `red`, `pink`, `purple`, `indigo`, `gray` 중 하나. 예전 hex 값은 가장 가까운 색으로 바뀜 (예전 기본값 `39d353`은 `blue`) | `blue` |
| `period` | `today`, `month`, `last30`, `allTime` | `allTime` |
| `tokens` | `compact` (1.2M) 또는 `full` (1,234,567) | `compact` |
| `cost` | `compact` ($1.2K) 또는 `full` ($1,234.50) | `full` |
| `currency` | `USD AUD BRL CAD CHF CNY EUR GBP HKD INR JPY KRW SGD TWD` | `USD` |
| `maxModels` | 1–10 | `3` |
| `weeks` | 활동 그래프 기간 4–53주 | `26` |
| `show` / `hide` | `tokens,cost,activeTime,models,modelRank,modelTokens,graph` 중 쉼표로 구분 | 모두 표시 |
| `footer` | 배너 아래 문구 (최대 60자, 제어 문자 제거). `footer=`처럼 비우면 문구 없음 | `TokenStats (Made By. rldn12134)` |

카드형은 모델을 폭에 맞는 만큼만(최대 3개) 보여 주며 `weeks`, `modelRank`, `modelTokens`는 쓰지 않습니다.
프로젝트에 대표 이미지가 있으면 배너에도 들어갑니다(세부 정보가 비공개여도 같습니다).

예시: `/embed/tokenstats.svg?layout=card&theme=auto&accent=purple&currency=KRW`

화폐 환산에는 token-monitor와 같은 고정 환율을 사용합니다.

## 데이터 수집 방식

동기화할 때마다 기기별로 다음을 가져옵니다.

1. `GET /api/stats` – 폴더별 오늘 / 이번 달 / 전체 기간 합계와 오늘의 세션.
2. `GET /api/fixed-ranges?daily=1` – 폴더·세션별 최근 31일 데이터 (리비전이 바뀐 경우에만).
3. `GET /api/all-time-projects` – 기기가 게시한 경우, 페이지로 나뉜 전체 기간 폴더 합계.
4. `GET /api/sync/settings/modelAliases` – token-monitor에서 공유한 모델 별칭 설정 (리비전이 바뀐 경우에만).

**모델 별칭**은 token-monitor의 "동기화 콘텐츠"에서 모델 별칭 공유를 켜면 적용됩니다. 직접 지정한 별칭
(예: `opus` → `claude-opus-5-5`)과 자동 병합 방식(`duplicates`, `prefix`)을 token-monitor와 같은 규칙으로
해석합니다. 원본 모델 이름은 그대로 저장하고 보여 줄 때 합치므로, 별칭을 바꾸면 과거 기록에도 바로 반영됩니다.

일별 데이터는 계속 보관되므로, TokenStats가 실행되는 동안 Hub의 31일 범위를 넘어 기록이 쌓입니다.
활동 그래프와 "최근 30일"은 이 일별 데이터로, 오늘 / 이번 달 / 전체 기간은 Hub의 합계로 계산합니다.

**활성 시간**은 세션마다 추정합니다. token-monitor가 측정한 생성 시간이 있으면 그 값을 쓰고, 없으면 세션
길이를 메시지당 최대 15분으로 제한해 계산합니다. 세션 데이터가 없으면 표시하지 않습니다.

## 개발

```bash
npm run dev      # Next.js 개발 서버 (HUB_URL에서 동기화도 함께 실행)
npm test         # Vitest
npm run lint     # TypeScript 타입 검사
```

코드 구성:

- `src/shared` – 포맷터, 배너 설정, SVG 렌더러 (서버와 배너 생성기 미리보기에서 함께 사용)
- `src/server/sync` – Hub 클라이언트, 데이터 수집, 백그라운드 동기화 워커 (`src/instrumentation.ts`에서 시작)
- `src/server/projects` – 프로젝트 그룹과 집계 쿼리
- `src/server/http` – 라우트 핸들러, `src/app` – Next.js 페이지와 API 라우트

## 라이선스

MIT

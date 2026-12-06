# 상세 가이드

[← README로 돌아가기](../README.md)

- [설치와 실행](#설치와-실행)
- [환경 변수](#환경-변수)
- [배너 설정](#배너-설정)
- [공개 설정](#공개-설정)
- [운영과 백업](#운영과-백업)
- [문제 해결](#문제-해결)
- [개발](#개발)

## 설치와 실행

### 동작 구조

```text
각 기기의 Token Monitor → Token Monitor Hub → TokenStats → SQLite
                                                  ↓
                                  프로젝트 상세 페이지 · SVG 배너
```

TokenStats는 사용 기록을 직접 수집하지 않습니다. 먼저 [Token Monitor](https://github.com/Javis603/token-monitor)와 Hub를 설치하고 기기의 사용량을 동기화하세요.

서버는 시작 시 데이터를 가져옵니다. 이후 실시간 변경 알림과 주기적 조회로 갱신합니다. 실시간 연결이 끊겨도 주기적 조회는 계속됩니다. 관리자 화면의 **지금 동기화**로 수동 갱신할 수도 있습니다.

### 배포 이미지 사용

[README의 설치 절차](../README.md#시작하기)는 배포 이미지를 사용합니다. Docker와 Docker Compose가 필요하며, Hub는 별도로 실행해야 합니다.

이미지 주소는 `ghcr.io/rldn12134/tokenstats`입니다. 사용 가능한 태그는 [릴리스 페이지](https://github.com/rldn12134/TokenStats/releases)에서 확인하세요. 현재 빌드 대상은 `linux/amd64`입니다.

운영 환경에서는 `latest` 대신 특정 릴리스 버전 태그를 권장합니다.

**Hub 주소는 컨테이너 기준입니다.** Docker 내부의 `localhost`는 호스트가 아니라 컨테이너 자신입니다.

- 호스트에서 실행 중인 Hub: `http://host.docker.internal:17321`
- 다른 서버나 컨테이너의 Hub: 해당 환경에서 접근 가능한 주소

Hub도 컨테이너에서 오는 연결을 받을 수 있어야 합니다.

### Docker로 소스 빌드

직접 수정한 코드를 실행하려면 소스에서 빌드할 수 있습니다.

```bash
git clone https://github.com/rldn12134/TokenStats.git
cd TokenStats
cp .env.example .env
```

`.env`에 Hub 연결 정보와 관리자 비밀번호를 설정하세요. 저장소의 `docker-compose.yml`은 `build: .`으로 소스를 빌드하도록 되어 있습니다. 이미 `image:`로 바꿨다면 해당 항목을 `build: .`으로 되돌리세요.

```bash
docker compose up -d --build
```

### Node.js로 실행

Node.js 20.9 이상과 npm이 필요합니다.

```bash
git clone https://github.com/rldn12134/TokenStats.git
cd TokenStats
npm ci
cp .env.example .env.local
```

`.env.local`에 Hub 연결 정보와 관리자 비밀번호를 설정하세요. Hub가 같은 컴퓨터에 있다면 `HUB_URL`에 `http://localhost:17321`을 사용할 수 있습니다.

```bash
npm run dev
```

[http://localhost:3000](http://localhost:3000)에서 확인합니다. 운영 모드에서는 다음 명령을 사용하세요.

```bash
npm run build
npm start
```

`better-sqlite3`의 네이티브 모듈을 빌드해야 하는 환경에서는 Python 3, make, C++ 컴파일러도 필요합니다.

## 환경 변수

Docker Compose는 `.env`, 로컬 실행은 `.env.local`을 사용하세요. 시작 파일은 [`.env.example`](../.env.example)입니다.

| 변수 | 용도 | 기본 동작 |
| --- | --- | --- |
| `HUB_URL` | Hub 주소 | 로컬에서 생략하면 동기화 안 함. Compose는 `http://host.docker.internal:17321` |
| `HUB_SECRET` | Hub 인증 시크릿 | Hub에서 인증을 사용하지 않으면 생략 가능 |
| `HUB_POLL_INTERVAL_MS` | 조회 간격(밀리초) | 기본 60,000ms, 최소 5,000ms |
| `ADMIN_PASSWORD` | 관리자 비밀번호 | 미설정 시 로그인 불가. Compose에서는 필수 |
| `SESSION_SECRET` | 관리자 세션 서명 키 | 생략하면 관리자 비밀번호에서 파생 |
| `DATABASE_PATH` | SQLite 파일 경로 | 로컬: `./data/tokenstats.db`, Docker: `/data/tokenstats.db` |
| `STATS_TIMEZONE` | 통계의 오늘 날짜를 판단할 시간대 | 로컬: 서버 시간대, Compose: `UTC` |
| `PUBLIC_BASE_URL` | 배너 코드에 사용할 공개 주소 | 생략하면 브라우저 접속 주소 사용 |
| `ALLOWED_DEV_ORIGINS` | 개발 서버에 허용할 추가 호스트 | 쉼표로 구분. LAN에서 개발할 때 사용 |

- 한국 기준 날짜를 사용하려면 `STATS_TIMEZONE=Asia/Seoul`로 설정하세요.
- `PUBLIC_BASE_URL`에는 `https://stats.example.com`처럼 외부에서 접속할 주소를 넣으세요.
- 기본 Compose는 `DATABASE_PATH`와 `ALLOWED_DEV_ORIGINS`를 전달하지 않습니다. Docker에서 변경하려면 Compose의 `environment`에도 추가하세요.

## 배너 설정

프로젝트 수정 페이지(`/admin/p/<슬러그>`)의 왼쪽 메뉴에서 **배너**를 열어 모양을 바꾸고 프로젝트 기본값으로 저장할 수 있습니다. Markdown과 HTML 코드 복사도 지원합니다.

특정 배너만 다르게 표시하려면 URL에 쿼리를 추가하세요.

```text
https://stats.example.com/embed/my-project.svg?layout=card&theme=light&period=last30&currency=KRW
```

| 설정 | 선택 항목 |
| --- | --- |
| 레이아웃 | 전체형(`full`), 카드형(`card`) |
| 테마 | 다크(`dark`), 라이트(`light`), 시스템 설정(`auto`) |
| 기간 | 오늘(`today`), 이번 달(`month`), 최근 30일(`last30`), 전체(`allTime`) |
| 모델 표시 | 제공사 로고(`models=icon`), 색(`models=color`) |
| 숫자·통화 | 토큰과 비용의 축약 표시, USD·KRW 등 통화 |
| 표시 항목 | 총 토큰, 비용, 활성 시간, 사용 모델, 모델 순위, 모델별 토큰, 활동 그래프 |
| 기타 | 강조 색, 모델 수, 그래프 주 수, 하단 문구 |

카드형은 모델 순위와 모델별 토큰을 표시하지 않습니다. URL에 지정하지 않은 설정은 프로젝트 기본값을 따릅니다.

GitHub README에 넣을 때는 외부에서 로그인 없이 접근할 수 있는 HTTPS 주소를 사용하세요. 로컬·내부망 주소는 사용할 수 없습니다.

## 공개 설정

### 프로젝트 상세 페이지

프로젝트 수정 페이지의 **공개 설정**에서는 실제 상세 페이지 미리보기 위에서 항목을 직접 켜고 끕니다. 바꾼 내용은 바로 저장됩니다. 새 프로젝트는 비공개로 만들어집니다.

- **공개**를 켜면 누구나 상세 페이지를 볼 수 있습니다. 끈 상태에서는 관리자만 상세 통계를 볼 수 있습니다.
- 홈 화면 목록에 올리려면 공개에 더해 **홈 목록에 표시**도 켜야 합니다. 이 항목은 공개일 때만 바꿀 수 있습니다.
- 상세 페이지와 배너는 **홈 목록에 표시** 여부와 관계없이 동작합니다. 끄면 링크와 배너로만 볼 수 있습니다.

공개 페이지에서는 다음 항목을 개별 설정할 수 있습니다.

- 비용, 활동 시간
- 모델·클라이언트별 사용량, 토큰 구성
- 일별 활동 그래프, 세션 목록

대표 이미지는 **기본 정보**에서 등록합니다.

폴더는 여러 프로젝트에 함께 넣을 수 있습니다. 다른 프로젝트에 이미 있는 폴더를 고를 때 **함께 포함**하면 두 프로젝트에 모두 속하고, **○○에서 옮기기**를 고르면 원래 프로젝트에서 빠집니다. 공유한 폴더의 토큰은 그 폴더를 포함한 모든 프로젝트에 전부 집계됩니다. 옮기면 원래 프로젝트에 폴더가 하나도 남지 않을 때는 거절됩니다.

### SVG 배너

**배너는 상세 페이지 공개 여부와 관계없이 공개됩니다.** 대표 이미지도 포함될 수 있습니다.

상세 페이지에서 숨긴 항목이 배너에는 표시될 수 있습니다. 배너의 표시 항목도 URL 쿼리로 바꿀 수 있으므로, 숨김 옵션은 접근 제한이 아닙니다. 민감한 통계를 보호하는 용도로 사용하지 마세요.

외부 공개 전에는 로그아웃 상태에서 배너와 상세 페이지를 확인하세요. 관리자 비밀번호는 강력하게 설정하고 HTTPS를 사용하세요. 운영 환경에서는 `SESSION_SECRET`도 별도의 긴 임의 문자열로 설정하는 것을 권장합니다. `.env`와 `.env.local`은 저장소에 커밋하지 마세요.

## 운영과 백업

### 데이터 보관

Docker Compose는 `tokenstats-data` 볼륨의 `/data`에 통계와 프로젝트 설정을 저장합니다. 볼륨을 삭제하면 해당 데이터도 삭제됩니다.

백업은 다음 중 한 방법을 사용하세요.

- 서비스를 중지한 뒤 데이터 디렉터리 전체 보관
- SQLite 온라인 백업 기능 사용

실행 중인 DB 파일만 복사하면 WAL에 남은 변경분이 누락될 수 있습니다.

### 수치와 갱신 시점

- **배너 캐시**: 기본 5분. GitHub 이미지 프록시 등 외부 캐시로 더 늦게 반영될 수 있습니다.
- **비용**: Hub에서 받은 USD 기준 값입니다. 다른 통화는 고정 환율로 환산하므로 실시간 환율이나 실제 청구 금액과 다를 수 있습니다.
- **활동 시간**: 생성 시간이나 세션 기록에 근거한 추정치입니다. 실제 작업 시간과 다를 수 있습니다.

## 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| 폴더가 안 보임 | Token Monitor가 Hub에 데이터를 전송했는지 확인하고 **지금 동기화** 실행 |
| Hub 연결 실패 | 서버·컨테이너에서 `HUB_URL`에 접근 가능한지 확인. Docker의 `localhost`에 주의 |
| Hub 인증 오류(401) | `HUB_SECRET`이 Hub 시크릿과 같은지 확인 |
| 관리자 로그인 불가 | `ADMIN_PASSWORD` 확인. 반복 실패했다면 잠시 후 재시도 |
| 홈에 프로젝트가 없음 | 프로젝트의 **세부 정보 공개** 설정 확인 |
| GitHub에 배너가 안 보임 | 공개 URL과 슬러그 확인. 외부에서 로그인 없이 접근 가능한지 확인 |
| 통계가 갱신되지 않음 | 마지막 동기화 결과 확인. 성공했다면 배너 캐시 반영 대기 |

## 개발

Next.js App Router, React, TypeScript, Tailwind CSS, SQLite(`better-sqlite3`)를 사용합니다.

```bash
npm run lint        # TypeScript 타입 검사: tsc --noEmit
npm test            # Vitest 테스트
npm run test:watch  # 테스트 변경 감지
npm run build       # 프로덕션 빌드
```

`npm run lint`는 ESLint를 실행하지 않습니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
    <img src="docs/brand/logo-light.svg" alt="TokenStats" height="64">
  </picture>
</p>

<p align="center">
  <em>AI와 일한 흔적, README에 박제해보세요!</em>
</p>

---

<p align="center">
  <picture>
    <img alt="Series" src="https://img.shields.io/badge/Needed%20It.%20Built%20It.-%231-blue">
  </picture>
  <picture>
    <img alt="GitHub Release" src="https://img.shields.io/github/v/release/rldn12134/TokenStats?label=Release">
  </picture>
  <picture>
    <img alt="GitHub License" src="https://img.shields.io/github/license/rldn12134/TokenStats">
  </picture>
</p>

<p align="center">
  <a href="https://tokenstats.rldn.xyz/p/tokenstats"><img src="https://tokenstats.rldn.xyz/embed/tokenstats.svg?theme=auto" alt="TokenStats 토큰 사용량" /></a>
</p>


<br />

## 안내
> TokenStats 프로젝트는 온전히 개인적으로 사용하기 위해 개발한 프로젝트으로 공개적으로 배포해 사용하는 것을 고려하지 않았으며. 다소 불칠절 할 수 있습니다.<br><br>
> 대부분의 코드는 생성형 AI가 작업 하였으며, 심각한 보안 이슈 등이 발생 하지 않는 이상 인간의 개입이 들어가지 않았습니다.<br>
> **서비스를 직접 구동하실 분들이 있는 경우 요청해 주시면 코드 리뷰를 진행한 뒤 배포된 버전을 이용하시는 걸 추천드립니다.**

## TokenStats 소개

[Token Monitor](https://github.com/Javis603/token-monitor)의 AI 사용 기록을 프로젝트별 통계와 README용 SVG 배너로 보여주는 서비스입니다.

- 여러 기기와 폴더의 사용량을 하나의 프로젝트로 묶습니다.
- 토큰·비용·활동 시간과 모델별 사용량을 확인합니다.
- 배너 디자인과 상세 페이지의 공개 항목을 설정합니다.
- 머리글 버튼으로 시스템·라이트·다크 테마를 고릅니다. 고른 값은 브라우저에 기억됩니다.

## 시작하기

**준비:** Docker와 Docker Compose, 사용량이 동기화된 Token Monitor Hub가 필요합니다. Hub는 [별도로 설치](https://github.com/Javis603/token-monitor#multi-device-sync)하세요.

### 1. 설치 파일 준비

배포된 Docker 이미지를 사용합니다. 소스를 직접 빌드할 필요는 없습니다.

```bash
git clone https://github.com/rldn12134/TokenStats.git
cd TokenStats
cp .env.example .env
```

`docker-compose.yml`의 `build: .`을 다음 항목으로 바꾸세요.

```yaml
image: ghcr.io/rldn12134/tokenstats:latest
```

### 2. Hub와 관리자 설정

`.env`에서 다음 값을 설정하세요.

- `HUB_URL`: 컨테이너에서 접근할 수 있는 Hub 주소
- `HUB_SECRET`: Hub의 인증 시크릿. 인증을 쓰지 않으면 비워 둡니다.
- `ADMIN_PASSWORD`: 관리자 로그인 비밀번호

> Hub가 호스트에서 실행 중이면 `http://host.docker.internal:17321`을 사용하세요. Docker 안의 `localhost`는 호스트가 아닙니다.

### 3. 실행

```bash
docker compose pull
docker compose up -d
```

[관리자 화면](http://localhost:3000/admin)에 접속해 설정한 비밀번호로 로그인하세요.

다른 실행 방법은 [상세 가이드](docs/guide.md#설치와-실행), 외부 공개 전 설정은 [공개 설정](docs/guide.md#공개-설정)을 참고하세요.

## 프로젝트 만들기

스크린샷은 예시 데이터입니다.

### 1. 동기화 확인

**지금 동기화**를 누릅니다. 결과가 **성공**이면 **새 프로젝트**를 누르세요.

![동기화 성공 상태와 새 프로젝트 버튼](docs/images/project-create-01-sync.png)

### 2. 폴더 선택 후 저장

`/admin`의 프로젝트 카드 목록에서 **새 프로젝트** 팝업을 엽니다.

1. 이름과 주소(URL에 쓰일 슬러그)를 입력합니다.
2. 같은 프로젝트에 속하는 폴더를 선택합니다. 다른 프로젝트의 폴더는 **함께 포함**하거나 **○○에서 옮기기**로 가져올 수 있습니다.
3. **프로젝트 만들기**를 누릅니다. 프로젝트는 비공개로 만들어집니다.

![이름·슬러그를 입력하고 두 폴더를 선택한 화면](docs/images/project-create-02-settings.png)

### 3. 프로젝트 확인

만들면 프로젝트 페이지로 이동합니다. 왼쪽 메뉴에서 다음을 설정하세요.

- **기본 정보**: 이름·아이콘·주소·소속 폴더를 바꾸고, 아래 위험 구역에서 프로젝트 이름을 입력해 삭제합니다.
- **공개 설정**: 실제 상세 페이지 미리보기 위에서 공개할 항목을 직접 켜고 끕니다. 바꾸면 바로 저장됩니다. 홈 화면에 올리려면 공개와 **홈 목록에 표시**를 모두 켜세요.
- **배너**: 배너 모양을 고르고 코드를 복사합니다.

![생성된 프로젝트와 보기·배너·수정 버튼](docs/images/project-create-03-result.png)

> **배너는 상세 페이지 공개 여부와 관계없이 공개됩니다.** 항목 숨김은 접근 제한이 아닙니다. 민감한 통계는 등록하지 마세요. [공개 범위 자세히 보기](docs/guide.md#공개-설정)

## README에 배너 넣기

프로젝트 페이지의 **배너** 메뉴에서 디자인을 고른 뒤 **Markdown** 코드를 복사해 README에 붙여 넣으세요.

예시의 서버 주소와 `my-project`를 본인의 주소와 슬러그로 바꾸세요.

```markdown
[![프로젝트 AI 사용 통계](https://stats.example.com/embed/my-project.svg)](https://stats.example.com/p/my-project)
```

GitHub에서 보이려면 외부 접속이 가능한 HTTPS 주소가 필요합니다. `PUBLIC_BASE_URL`에 해당 주소를 설정하세요.

## 상세 가이드

- [Node.js 실행 · 소스 빌드](docs/guide.md#설치와-실행)
- [환경 변수](docs/guide.md#환경-변수) · [배너 옵션](docs/guide.md#배너-설정)
- [공개 설정](docs/guide.md#공개-설정) · [운영과 백업](docs/guide.md#운영과-백업)
- [문제 해결](docs/guide.md#문제-해결) · [개발](docs/guide.md#개발)

## 라이선스

[MIT](LICENSE) 라이선스로 배포됩니다.

## 관련 · 참고 프로젝트

- [token-monitor](https://github.com/Javis603/token-monitor)
- [tokscale](https://github.com/junhoyeo/tokscale)

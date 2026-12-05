# main push 시 Docker 이미지 자동 빌드·릴리즈 설계

## 의도

`main`에 push될 때마다 사람이 손대지 않아도 검증된 Docker 이미지가 GHCR에 올라가고, 버전 태그와
GitHub Release가 함께 만들어지게 한다. 서버에서는 `docker pull`만으로 최신 버전이나 특정 버전을 받을 수 있다.

## 목표 / 비목표

- 목표: `main` push → lint·test 통과 → amd64 이미지 빌드·push → 패치 버전 자동 증가 → git 태그와 GitHub Release 생성
- 비목표: arm64 이미지, Docker Hub, 서버 자동 배포, `package.json` 버전 자동 커밋
- 실패로 보는 경우: 테스트가 깨진 코드가 `latest`로 나감 / 이미지 없이 Release만 생김 / 연속 push로 같은 버전 태그가 충돌함

## 접근 방식

| 방식 | 장단점 | 결정 |
| --- | --- | --- |
| A. git 태그 기준 증가 | main에 커밋하지 않아 브랜치 보호나 CI 루프 문제가 없음. 대신 `package.json` 버전이 뒤처질 수 있음 | **선택** |
| B. package.json 버전을 올려 main에 커밋 | 버전이 파일에 반영되지만 봇 커밋이 생기고 브랜치 보호와 충돌함 | 제외 |
| C. 커밋 메시지(Conventional Commits) 기반 | 현재 커밋 메시지 규칙이 섞여 있어 맞지 않음 | 제외 |

## 결정된 사항 (사용자)

- 레지스트리: GHCR, `ghcr.io/rldn12134/tokenstats` (GHCR 경로는 소문자만 허용)
- 아키텍처: `linux/amd64`만
- 빌드 전 `npm run lint`, `npm test`를 먼저 실행하고, 실패하면 이미지를 push하지 않음
- 버전 규칙(A안)
  - 최신 `vX.Y.Z` 태그의 패치를 +1 함
  - 태그가 없거나 `package.json` version이 최신 태그보다 높으면 `package.json` version을 그대로 씀
  - 그래서 첫 릴리즈는 `v0.1.0`이고, 메이저·마이너는 `package.json`을 올려서 바꿈

## 설계

`.github/workflows/release.yml` 하나를 만든다.

- 트리거: `push` on `main`, 그리고 수동 실행용 `workflow_dispatch`
- `concurrency: release` (`cancel-in-progress: false`): 연속 push를 순서대로 처리해 버전 충돌을 막음
- job `verify`: Node 22, `npm ci`, `npm run lint`, `npm test`
- job `check` (`main`에서만 실행): 현재 커밋이 `origin/main`의 최신 커밋이고 아직 `vX.Y.Z` 태그가 없을 때만
  릴리즈함. 오래된 run을 다시 실행해 `latest`가 예전 코드로 돌아가거나, 같은 커밋이 두 번 릴리즈되는 일을 막음
  (최종 리뷰에서 추가)
- job `release` (`needs: [verify, check]`, `check`가 허용할 때만 실행, 권한 `contents: write`, `packages: write`)
  1. 태그까지 받도록 `fetch-depth: 0`으로 checkout하고, 위 규칙대로 다음 버전을 계산함
  2. buildx 설정, `GITHUB_TOKEN`으로 GHCR 로그인
  3. `docker/metadata-action`으로 이미지 태그 `X.Y.Z`, `X.Y`, `latest`, `sha-<짧은 SHA>`와 OCI 라벨을 만듦
  4. `docker/build-push-action`으로 빌드·push함 (GHA 캐시 사용)
  5. 이미지 push가 성공한 뒤에만 `gh release create vX.Y.Z --target <sha> --generate-notes`로 태그와
     Release를 만듦. 릴리즈 노트에는 `docker pull` 명령을 넣음
- README의 Docker 섹션에 GHCR 이미지 사용법을 짧게 추가함

## 빌더 판단 / 참고

- 처음 push된 GHCR 패키지는 기본이 비공개다. 공개하려면 GitHub 패키지 설정에서 한 번 바꿔야 한다.
- `GITHUB_TOKEN`으로 만든 태그는 다른 워크플로를 다시 실행시키지 않으므로 루프가 생기지 않는다.
- 액션 버전은 작성 시점의 최신 메이저를 쓴다.

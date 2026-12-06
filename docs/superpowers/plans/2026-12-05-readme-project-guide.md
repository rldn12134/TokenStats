# 프로젝트 생성 스크린샷 가이드 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** README의 프로젝트 생성 절차에 실제 화면 세 장과 한국어 설명을 추가한다.

**Architecture:** 임시 예시 Hub와 SQLite를 사용하는 별도 로컬 서버를 실행한다. Playwright로 실제 UI에서 프로젝트를 생성하고 화면을 캡처한 뒤 README에 연결한다.

**Tech Stack:** Next.js, SQLite, Playwright, Markdown.

**Spec:** `docs/superpowers/specs/2026-12-05-readme-project-guide-design.md`

## Global Constraints

- 기존 데이터와 프로젝트 설정 및 애플리케이션 코드는 변경하지 않는다.
- 이미지 설명은 한국어로 작성하며 예시 데이터임을 명시한다.
- 임시 실행 파일과 데이터베이스는 `/tmp/opencode` 아래에 둔다.
- 테스트 도구를 package.json 또는 lockfile에 추가하지 않는다.

## Review Focus

- 예시 데이터만 보이고 개인 경로와 비밀값이 노출되지 않는지 확인한다.
- 한국어 글꼴이 정상 표시되고 주요 버튼과 입력값이 잘리지 않는지 확인한다.
- 저장 결과가 실제 UI 동작으로 생성된 것인지 확인한다.
- README의 이미지 경로와 단계별 설명이 실제 화면과 일치하는지 확인한다.
- 임시 서버를 종료하고 기존 README 변경을 보존한다.

### Task 1: 실제 화면 캡처와 README 반영

**Files:**
- Create: `docs/images/project-create-01-sync.png`
- Create: `docs/images/project-create-02-settings.png`
- Create: `docs/images/project-create-03-result.png`
- Modify: `README.md`의 `프로젝트 만들기`

**Interfaces:** 예시 Hub 데이터를 실제 동기화 경로로 입력하고, 실제 관리자 UI에서 생성한 프로젝트를 캡처한다.

- [x] 실행 의존성과 브라우저를 준비하고 임시 Hub 및 분리된 DB로 서버를 실행한다.
- [x] 화면의 요소를 확인한 뒤 동기화 상태, 프로젝트 입력, 저장 결과를 캡처한다. 폰트와 민감 정보 노출 여부를 직접 검토한다.
- [x] README에 세 단계의 설명, 이미지 및 예시 데이터 안내를 추가한다.
- [x] 이미지 파일과 로컬 링크를 검사하고 `git diff --check`가 성공하는지 확인한다.
- [x] 임시 서버를 종료하고 최종 diff에 문서와 이미지 외 제품 변경이 없는지 확인한다. 커밋은 별도 요청이 없으면 하지 않는다.

## 검증 결과

- Playwright에서 실제 동기화 요청, 두 폴더 선택, 프로젝트 생성과 목록의 저장 결과를 확인했다.
- 세 PNG의 한글 표시와 주요 입력값·버튼을 확인했다. 각 파일은 1MB 미만이다.
- 로컬 이미지 링크 검사와 `git diff --check`, `npm run lint`가 통과했다.
- 기존 테스트 24개 파일, 337개 테스트가 통과했다.
- 임시 Hub와 Next.js 서버를 종료했다. 제품 코드와 의존성 파일은 변경하지 않았다.

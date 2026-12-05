# main push 시 Docker 이미지 자동 릴리즈 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `main` push 시 lint·test → GHCR 이미지 빌드·push → 패치 버전 자동 증가 태그와 GitHub Release 생성.

**Architecture:** 버전 계산은 로컬에서 테스트할 수 있도록 `.github/scripts/next-version.sh`로 분리하고, `.github/workflows/release.yml`이 `verify` → `release` 두 job으로 실행한다.

**Tech Stack:** GitHub Actions, docker/buildx·metadata·build-push·login 액션, `gh` CLI, bash.

**Spec:** `docs/superpowers/specs/2026-12-05-docker-release-workflow-design.md`

## Global Constraints

- 이미지: `ghcr.io/rldn12134/tokenstats` (소문자), 플랫폼 `linux/amd64`만
- 버전: 최신 `vX.Y.Z` 태그 패치+1. 태그가 없거나 `package.json` version이 더 높으면 `package.json` version 사용
- 이미지 태그: `X.Y.Z`, `X.Y`, `latest`, `sha-<짧은 SHA>`
- main에 커밋하지 않음. 이미지 push 성공 후에만 태그·Release 생성
- `concurrency: release`, `cancel-in-progress: false`

## Review Focus

1. 태그가 하나도 없는 첫 실행 → `v0.1.0`
2. `package.json`을 `0.2.0`으로 올렸는데 최신 태그가 `v0.1.5` → `v0.2.0`
3. `vX.Y.Z` 형식이 아닌 태그(`v1.0.0-rc1`, `foo`)가 섞여 있음 → 무시
4. 버전 정렬은 숫자 기준 (`v0.1.10` > `v0.1.9`)
5. 이미지 빌드 실패 → 태그·Release가 생기지 않아야 함 (단계 순서로 보장)

---

### Task 1: 다음 버전 계산 스크립트

**Files:**
- Create: `.github/scripts/next-version.sh`
- Test: `.github/scripts/next-version.test.sh`

**Interfaces:**
- Produces: `next-version.sh <package_version> [tag ...]` → stdout에 `X.Y.Z`(`v` 없음) 한 줄. 워크플로는 `git tag -l 'v*'` 결과를 인자로 넘긴다.

- [ ] **Step 1: 테스트 작성** – 케이스: `0.1.0` + 태그 없음 → `0.1.0`; `0.1.0` + `v0.1.0` → `0.1.1`; `0.1.0` + `v0.1.9 v0.1.10` → `0.1.11`; `0.2.0` + `v0.1.5` → `0.2.0`; `0.1.0` + `v0.1.3 v1.0.0-rc1 foo` → `0.1.4`; `0.1.0` + `v0.1.0`(같음) → `0.1.1`
- [ ] **Step 2: 실행해 실패 확인** – `bash .github/scripts/next-version.test.sh` → FAIL
- [ ] **Step 3: 구현** – `^v[0-9]+\.[0-9]+\.[0-9]+$`만 필터, `sort -V`로 최신 선택, `package.json` 버전과 `sort -V`로 비교
- [ ] **Step 4: 실행해 통과 확인** – 모든 케이스 PASS
- [ ] **Step 5: 커밋**

### Task 2: 릴리즈 워크플로와 README

**Files:**
- Create: `.github/workflows/release.yml`
- Modify: `README.md` (Docker 실행 부분)

- [ ] **Step 1: 워크플로 작성** – 설계 문서의 단계대로. 버전 계산은 Task 1 스크립트 사용. Release 노트에 `docker pull ghcr.io/rldn12134/tokenstats:X.Y.Z` 포함
- [ ] **Step 2: 검증** – `actionlint`(가능하면)로 문법 검사, 스크립트 테스트 재실행, `docker build`가 가능하면 로컬 빌드 확인
- [ ] **Step 3: README에 GHCR 이미지 사용법 추가**
- [ ] **Step 4: 커밋**

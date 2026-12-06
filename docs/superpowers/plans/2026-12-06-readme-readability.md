# README 가독성 개선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 한국어 README를 필수 사용 흐름 중심으로 줄이고 상세 설명은 별도 가이드에 보존한다.

**Architecture:** README와 docs/guide.md가 서로 연결되며, 중복 설정 설명은 가이드에 모은다. 기존 스크린샷은 README에 유지한다.

**Tech Stack:** Markdown, Python 문서 링크 검사.

**Spec:** `docs/superpowers/specs/2026-12-06-readme-readability-design.md`

## Global Constraints

- 한국어를 유지하고 앱 코드와 기존 이미지·환경 파일·의존성을 변경하지 않는다.
- 기존 README의 필수 설정과 운영 정보는 가이드에 보존한다.
- 공개 배너와 숨김 설정의 한계는 README에서 바로 볼 수 있어야 한다.
- 커밋·푸시하지 않고 기존 작업을 보존한다.

## Review Focus

- Docker 시작 흐름에 Hub 선행 설치 및 관리자 비밀번호 설정이 빠지지 않는지 확인한다.
- 기존 환경 변수 9개와 동작 차이가 가이드에 보존되는지 확인한다.
- 문서 이동으로 이미지·상대 링크·앵커가 깨지지 않는지 확인한다.
- 기존 스크린샷 3장과 필수 공개 주의사항이 README에 남는지 확인한다.
- README의 표시 본문이 실제로 짧아지고 문장 중복이 줄었는지 확인한다.

### Task 1: README 축약과 상세 가이드 분리

**Files:** Modify `README.md`; create `docs/guide.md`.

**Interfaces:** README는 설치와 사용 흐름을 제공하며 상세 항목은 guide.md의 제목 앵커로 연결한다. 가이드에서 README로 돌아갈 수 있어야 한다.

- [x] 기존 README와 이미지의 사본·해시를 임시 작업 폴더에 보관하고 새 가이드·링크가 아직 없음을 문서 검사로 확인한다.
- [x] `docs/guide.md`에 기존 실행·설정·배너 옵션·운영·문제 해결·개발 안내를 옮긴다. 상대 경로는 docs 기준으로 수정한다.
- [x] README를 짧은 소개·Docker 설치·프로젝트 생성·배너 예제 중심으로 편집한다. 스크린샷과 보안 주의사항은 유지한다.
- [x] 로컬 링크·앵커·이미지 해시·필수 설정 보존 및 본문 축소를 검사하고 `git diff --check`를 실행한다.
- [x] 별도 읽기 전용 검토로 한국어 흐름과 정보 누락 여부를 확인한다. 커밋·푸시는 하지 않는다.

## 검증 결과

- README 274→121줄, 글자 수 약 68% 감소.
- 환경 변수 9개, 운영 주의사항, 이미지 3장의 원본 해시 보존 확인.
- 로컬 링크·앵커·코드 블록·npm 명령 및 `git diff --check` 검사 통과.
- 테스트 24개 파일, 337개 통과.
- 별도 읽기 전용 검토에서 수정 필요 사항 없음.

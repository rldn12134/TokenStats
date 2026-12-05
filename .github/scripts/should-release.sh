#!/usr/bin/env bash
# 사용법: should-release.sh <커밋 SHA> <main 최신 SHA> [이 커밋을 가리키는 태그 ...]
# main의 최신 커밋이고 아직 vX.Y.Z 태그가 없을 때만 true를 출력한다.
# 오래된 run을 다시 실행해 latest가 예전 코드로 돌아가거나, 같은 커밋이 두 번 릴리즈되는 것을 막는다.
set -euo pipefail

sha="$1"
main_sha="$2"
shift 2

if [[ "$sha" != "$main_sha" ]]; then
  echo "skip: $sha is not the tip of main ($main_sha)" >&2
  echo false
  exit 0
fi

for tag in "$@"; do
  if [[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    echo "skip: $sha is already released as $tag" >&2
    echo false
    exit 0
  fi
done

echo true

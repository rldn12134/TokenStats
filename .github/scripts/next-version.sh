#!/usr/bin/env bash
# 사용법: next-version.sh <package.json version> [git tag ...]
# 최신 vX.Y.Z 태그의 패치를 1 올린다. 태그가 없거나 package.json 버전이 더 높으면 package.json 버전을 쓴다.
set -euo pipefail

semver='^[0-9]+\.[0-9]+\.[0-9]+$'

base="${1:-}"
if [[ ! "$base" =~ $semver ]]; then
  echo "invalid package version: '$base'" >&2
  exit 1
fi
shift

latest=""
for tag in "$@"; do
  version="${tag#v}"
  if [[ "$tag" == v* && "$version" =~ $semver ]]; then
    latest="$(printf '%s\n%s\n' "$latest" "$version" | sed '/^$/d' | sort -V | tail -n 1)"
  fi
done

if [[ -z "$latest" ]]; then
  echo "$base"
  exit 0
fi

if [[ "$base" != "$latest" && "$(printf '%s\n%s\n' "$base" "$latest" | sort -V | tail -n 1)" == "$base" ]]; then
  echo "$base"
  exit 0
fi

IFS=. read -r major minor patch <<<"$latest"
echo "$major.$minor.$((patch + 1))"

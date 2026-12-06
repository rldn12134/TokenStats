#!/usr/bin/env bash
# 실행: bash .github/scripts/next-version.test.sh
set -u

script="$(dirname "$0")/next-version.sh"
failures=0

expect() {
  local want="$1"
  shift
  local got
  got="$(bash "$script" "$@" 2>/dev/null)"
  if [[ "$got" == "$want" ]]; then
    echo "PASS: $* -> $want"
  else
    echo "FAIL: $* -> want '$want', got '$got'"
    failures=$((failures + 1))
  fi
}

expect_error() {
  if bash "$script" "$@" >/dev/null 2>&1; then
    echo "FAIL: $* -> expected error"
    failures=$((failures + 1))
  else
    echo "PASS: $* -> error"
  fi
}

expect 0.1.0 0.1.0
expect 0.1.1 0.1.0 v0.1.0
expect 0.1.11 0.1.0 v0.1.9 v0.1.10
expect 0.2.0 0.2.0 v0.1.5
expect 0.1.4 0.1.0 v0.1.3 v1.0.0-rc1 foo
expect 0.1.6 0.1.0 v0.1.5 v0.1.2
expect_error
expect_error not-a-version

if ((failures > 0)); then
  echo "$failures test(s) failed"
  exit 1
fi
echo "all tests passed"

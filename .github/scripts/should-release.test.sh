#!/usr/bin/env bash
# 실행: bash .github/scripts/should-release.test.sh
set -u

script="$(dirname "$0")/should-release.sh"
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

expect true aaa aaa
expect true aaa aaa foo v1.0.0-rc1
expect false aaa bbb
expect false aaa aaa v0.1.3
expect false aaa aaa foo v0.1.3

if ((failures > 0)); then
  echo "$failures test(s) failed"
  exit 1
fi
echo "all tests passed"

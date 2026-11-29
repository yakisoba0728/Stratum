#!/bin/sh
# Runs e2e specs on CI (the Runquill runners) instead of this machine.
# It commits HEAD plus the working-tree state of the given files to a throwaway branch ci/<name> (through a temporary
# index, so the shared checkout, its index and other people's uncommitted work are untouched), dispatches the CI
# workflow there with only those specs, waits, and prints the result. Exit status is the run's.
#
#   scripts/ci-e2e.sh [--all] [--full <spec>]... <name> <changed file or dir>... -- <spec>...
#   scripts/ci-e2e.sh slider src/react/slider src/css/components/slider.css tests/e2e/slider.spec.ts -- tests/e2e/slider.spec.ts
#   scripts/ci-e2e.sh --full tests/e2e/menu.spec.ts wave -- (whole suite; menu.spec in full on every engine)
#
# With no specs after `--`, the whole suite runs. Chromium runs every test; WebKit and Firefox only those tagged @cross,
# except the --full specs (new or reworked behaviour: every test in every engine), or everything with --all (slow: twice
# the jobs the runner fleet takes at once; keep it for releases). The branch is force-pushed on every call and can be
# deleted after.
set -eu

all=false
full=""
while :; do
  case "${1:-}" in
    --all) all=true; shift ;;
    --full) [ $# -ge 2 ] || { echo "--full: spec 경로 필요" >&2; exit 2; }; full="$full $2"; shift 2 ;;
    *) break ;;
  esac
done
full=${full# }
[ $# -ge 1 ] || { echo "usage: $0 [--all] <name> <file>... -- <spec>..." >&2; exit 2; }
name=$1; shift
case "$name" in *[!a-z0-9-]*|"") echo "name: lowercase letters, digits and - only" >&2; exit 2;; esac
files=""
while [ $# -gt 0 ] && [ "$1" != "--" ]; do files="$files $1"; shift; done
[ "${1:-}" = "--" ] && shift
specs="$*"

cd "$(git rev-parse --show-toplevel)"
idx=$(mktemp); trap 'rm -f "$idx"' EXIT
GIT_INDEX_FILE=$idx git read-tree HEAD
# shellcheck disable=SC2086 # one argument per path
[ -n "$files" ] && GIT_INDEX_FILE=$idx git add -A -- $files
tree=$(GIT_INDEX_FILE=$idx git write-tree)
commit=$(git commit-tree "$tree" -p HEAD -m "ci-e2e: $name")
branch="ci/$name"
git push -q -f origin "$commit:refs/heads/$branch"
out=$(gh workflow run CI --ref "$branch" -f specs="$specs" -f all_engines="$all" -f full_specs="$full" 2>&1) || { echo "$out" >&2; exit 1; }
echo "ci-e2e: $branch @ ${commit%"${commit#???????}"} — specs: ${specs:-전체}${full:+, 모든 엔진: $full}"

# gh prints the new run's URL; older versions don't, so fall back to matching the run by commit.
id=$(printf '%s' "$out" | sed -n 's|.*/actions/runs/\([0-9]*\).*|\1|p' | head -1)
for _ in $(seq 1 30); do
  [ -n "$id" ] && break
  sleep 4
  id=$(gh run list --branch "$branch" --workflow CI --limit 5 --json databaseId,headSha -q ".[] | select(.headSha == \"$commit\") | .databaseId" | head -1)
done
[ -n "$id" ] || { echo "ci-e2e: run not found" >&2; exit 1; }
echo "ci-e2e: https://github.com/$(gh repo view --json nameWithOwner -q .nameWithOwner)/actions/runs/$id"

until [ "$(gh run view "$id" --json status -q .status)" = "completed" ]; do sleep 20; done
gh run view "$id" --json jobs -q '.jobs[] | "  " + .name + ": " + (.conclusion // "-")'
conclusion=$(gh run view "$id" --json conclusion -q .conclusion)
if [ "$conclusion" != "success" ]; then
  gh run view "$id" --log-failed | grep -E "##\[error\]|✘|[0-9]+ (passed|failed|flaky|skipped)|Error:|Expected|Received|^\s+at .*spec" | head -80
  echo "ci-e2e: $conclusion (전체 결과물: gh run download $id)"
  exit 1
fi
# Success alone says nothing about what ran (--pass-with-no-tests, one retry): print each job's counts.
gh run view "$id" --log | grep -E "[0-9]+ (passed|failed|flaky|skipped)" | sed -E 's/\t[^\t]*\t[0-9TZ:.-]+ +/  /' | head -40
echo "ci-e2e: success"

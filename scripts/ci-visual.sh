#!/bin/sh
# Takes the screenshots for visual review on CI (GitHub-hosted runners) and downloads them here.
# It commits HEAD plus the working tree to a throwaway branch ci/visual-<name> (through a temporary index, so the shared
# checkout, its index and other people's uncommitted work are untouched), and pushing that branch runs
# .github/workflows/visual.yml; it waits, downloads every screens-* artifact and merges the shards into one tree with one
# index.json. Exit status is non-zero if the run failed (what was shot is still downloaded) or nothing came back.
#
#   scripts/ci-visual.sh <name> [pages]
#   scripts/ci-visual.sh look                      every screen (~240 PNGs, 3 jobs)
#   scripts/ci-visual.sh dlg dialog,states         narrowed: route/page ids, site, playground, states, motion, state names
#
# Into $CI_VISUAL_DIR if set, else <scratchpad>/screens/<name>. The branch is force-pushed on every call and can be deleted after.
set -eu

case $# in 1|2) ;; *) echo "usage: $0 <name> [pages]" >&2; exit 2;; esac
name=$1
pages=${2:-}
case "$name" in *[!a-z0-9-]*|"") echo "name: lowercase letters, digits and - only" >&2; exit 2;; esac
case "$pages" in *[!a-z0-9,/\ -]*) echo "pages: lowercase letters, digits, - / , and spaces only" >&2; exit 2;; esac
dest=${CI_VISUAL_DIR:-/tmp/claude-1000/-home-yakihyuk0728-projects-Stratum/a306024e-1400-4428-af11-7c8ea7461d09/scratchpad/screens/$name}

cd "$(git rev-parse --show-toplevel)"
idx=$(mktemp); dl=$(mktemp -d); trap 'rm -rf "$idx" "$dl"' EXIT
GIT_INDEX_FILE=$idx git read-tree HEAD
GIT_INDEX_FILE=$idx git add -A
tree=$(GIT_INDEX_FILE=$idx git write-tree)
# The workflow reads the `Screens:` line (a push carries no inputs).
msg="ci-visual: $name"
[ -n "$pages" ] && msg="$msg

Screens: $pages"
commit=$(git commit-tree "$tree" -p HEAD -m "$msg")
branch="ci/visual-$name"
git push -q -f origin "$commit:refs/heads/$branch"
echo "ci-visual: $branch @ ${commit%"${commit#???????}"} — 화면: ${pages:-전체}"

id=
for _ in $(seq 1 45); do
  sleep 4
  id=$(gh run list --branch "$branch" --event push --limit 10 --json databaseId,headSha,workflowName \
    -q ".[] | select(.headSha == \"$commit\" and .workflowName == \"Visual\") | .databaseId" | head -1)
  [ -n "$id" ] && break
done
[ -n "$id" ] || { echo "ci-visual: run not found" >&2; exit 1; }
echo "ci-visual: https://github.com/$(gh repo view --json nameWithOwner -q .nameWithOwner)/actions/runs/$id"

until [ "$(gh run view "$id" --json status -q .status)" = "completed" ]; do sleep 20; done
gh run view "$id" --json jobs -q '.jobs[] | "  " + .name + ": " + (.conclusion // "-")'
conclusion=$(gh run view "$id" --json conclusion -q .conclusion)
if [ "$conclusion" != "success" ]; then
  gh run view "$id" --log-failed | grep -E "##\[error\]|✘|[0-9]+ (passed|failed|flaky|skipped)|Error:|Expected|Received|^\s+at .*spec" | head -60 || true
fi

# One tree from the shards: the PNG paths never collide; the index.json files are joined.
gh run download "$id" -p 'screens-*' -D "$dl" || true
rm -rf "$dest"; mkdir -p "$dest"
for d in "$dl"/screens-*; do [ -d "$d" ] && cp -R "$d"/. "$dest"/; done
rm -f "$dest/index.json"
node -e '
  const fs = require("fs");
  const [out, ...parts] = process.argv.slice(1);
  const screens = parts.filter((p) => fs.existsSync(p)).flatMap((p) => JSON.parse(fs.readFileSync(p, "utf8")).screens);
  screens.sort((a, b) => a.file.localeCompare(b.file));
  fs.writeFileSync(out, JSON.stringify({ count: screens.length, screens }, null, 1) + "\n");
' "$dest/index.json" "$dl"/screens-*/index.json
count=$(find "$dest" -name '*.png' | wc -l | tr -d ' ')
echo "ci-visual: $count PNG → $dest"
[ "$conclusion" = "success" ] || { echo "ci-visual: $conclusion (전체 결과물: gh run download $id)" >&2; exit 1; }
[ "$count" -gt 0 ] || { echo "ci-visual: no screenshots" >&2; exit 1; }
echo "ci-visual: success"

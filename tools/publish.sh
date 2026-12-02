#!/usr/bin/env bash
# Publish this repository to GitHub the way it was written:
#   - small, self-contained fixes go straight to main;
#   - each feature becomes an issue (from docs/issues/) and a pull request that closes it, squash-merged.
#
# The local history is linear. tools/publish-plan.tsv lists its steps in order:
#   direct <last-commit>                       push everything up to this commit to main
#   pr     <last-commit> <branch> <issue-nnn>  open a pull request for the commits since the previous step
#
# Run once, from a clone that holds the full local history (see tools/README.md):
#   REPO=harshbhx/stowaway tools/publish.sh
#
# Needs: git, gh (logged in as the repository owner). Safe to re-run: finished steps are skipped.
set -euo pipefail

REPO="${REPO:-harshbhx/stowaway}"
OWNER="${REPO%%/*}"
PLAN="tools/publish-plan.tsv"
STATE=".git/publish-state"
NAME="Harsh Bhanushali"
EMAIL="bhanushaliharsh434@gmail.com"

say() { printf '\n== %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

command -v gh >/dev/null || die "install the GitHub CLI (gh)"
[ "$(gh api user --jq .login)" = "$OWNER" ] || die "gh is not logged in as $OWNER"
[ -f "$PLAN" ] || die "run from the repository root"
[ -z "$(git status --porcelain --untracked-files=no)" ] || die "commit or stash local changes first"

# Every commit is authored and committed by the owner. Nothing else is added to any message.
export GIT_AUTHOR_NAME="$NAME" GIT_AUTHOR_EMAIL="$EMAIL" GIT_COMMITTER_NAME="$NAME" GIT_COMMITTER_EMAIL="$EMAIL"
git config user.name "$NAME"; git config user.email "$EMAIL"

if ! gh repo view "$REPO" >/dev/null 2>&1; then
  say "Creating $REPO (private until you are ready)"
  gh repo create "$REPO" --private \
    --description "Which invasive species reaches your country next? A Relate graph of 79,621 first sightings, graded against the ten years that followed." \
    --homepage "https://stowaway.byharsh.cv"
fi
git remote get-url origin >/dev/null 2>&1 || git remote add origin "https://github.com/$REPO.git"
gh repo edit "$REPO" --add-topic relate --add-topic relate-neo4j-hackathon --add-topic graph-database --add-topic neo4j \
  --add-topic invasive-species --add-topic webassembly --enable-issues --delete-branch-on-merge >/dev/null

touch "$STATE"
done_step() { grep -qxF "$1" "$STATE"; }
mark() { echo "$1" >> "$STATE"; }

# ---------------------------------------------------------------- labels and issues
if ! done_step issues; then
  say "Creating labels and issues"
  for l in feature:1E7A55 test:335C8E relate:0F1B2D model:8A5A00 evaluation:8A5A00 data:4A5D78 site:C2372B design:C2372B ci:4A5D78 accessibility:335C8E; do
    gh label create "${l%%:*}" --color "${l##*:}" --repo "$REPO" --force >/dev/null
  done
  for f in docs/issues/0*.md; do
    title=$(sed -n 's/^title: "\(.*\)"$/\1/p' "$f")
    labels=$(sed -n 's/^labels: \[\(.*\)\]$/\1/p' "$f")
    # the body is everything after the front matter, with repository links made absolute
    body=$(awk 'f>=2{print} /^---$/{f++}' "$f" | sed "s#](\.\./#](https://github.com/$REPO/blob/main/docs/#g")
    gh issue create --repo "$REPO" --title "$title" --label "$labels" --body "$body" >/dev/null
    echo "  issue: $title"
  done
  mark issues
fi

# ---------------------------------------------------------------- replay the plan
prev=""
while IFS=$'\t' read -r kind last branch issue; do
  [ -z "${kind:-}" ] || [ "${kind#\#}" != "$kind" ] && continue
  step="$kind:$last"
  if done_step "$step"; then prev="$last"; continue; fi
  range=$([ -z "$prev" ] && echo "$last" || echo "$prev..$last")

  if [ "$kind" = direct ]; then
    say "Pushing to main: $(git log --oneline $range | wc -l | tr -d ' ') commits up to $(git log -1 --format=%s "$last")"
    if [ -z "$prev" ]; then
      git push origin "$last:refs/heads/main"
    else
      git fetch -q origin main
      git checkout -q -B publish origin/main
      git cherry-pick --allow-empty --keep-redundant-commits "$prev..$last" >/dev/null
      git push origin publish:main
    fi
  else
    file=$(ls docs/issues/"$issue"-*.md)
    title=$(sed -n 's/^title: "\(.*\)"$/\1/p' "$file")
    number=$((10#$issue))
    say "Pull request for issue #$number: $title"
    git fetch -q origin main
    git checkout -q -B "$branch" origin/main
    git cherry-pick "$prev..$last" >/dev/null
    git push -q -u origin "$branch" --force-with-lease
    commits=$(git log --reverse --format='- %s' "origin/main..$branch")
    outcome=$(awk '/^## Outcome/{f=1;next} f' "$file")
    body=$(printf 'Closes #%s.\n\n## What changed\n\n%s\n\n## Outcome\n\n%s\n' "$number" "$commits" "$outcome")
    pr=$(gh pr create --repo "$REPO" --base main --head "$branch" --title "$title" --body "$body" | grep -o '[0-9]*$')
    # wait for CI when it exists, then squash-merge; the squash commit carries the same body and nothing else
    gh pr checks "$pr" --repo "$REPO" --watch --interval 20 >/dev/null 2>&1 || true
    gh pr merge "$pr" --repo "$REPO" --squash --delete-branch --subject "$title (#$pr)" --body "$(printf '%s\n' "$commits")"
  fi
  mark "$step"
  prev="$last"
done < "$PLAN"

git fetch -q origin main
git checkout -q main 2>/dev/null || git checkout -q -b main origin/main
say "Checking that GitHub's main has exactly the local tree"
[ "$(git rev-parse "origin/main^{tree}")" = "$(git rev-parse "$prev^{tree}")" ] || die "trees differ: do not continue, compare origin/main with $prev"
git reset -q --hard origin/main
say "Published. Authors on main:"
git log --format='%an <%ae>' origin/main | sort | uniq -c

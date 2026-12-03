# tools

## `publish.sh`

Publishes the local history to GitHub the way it was written: small fixes go straight to `main`, and each feature becomes an issue (from [`docs/issues/`](../docs/issues)) and a pull request that closes it, squash-merged.

```sh
gh auth status                 # must be logged in as the repository owner
REPO=harshbhx/stowaway tools/publish.sh
```

What it does, in order:

1. Creates the repository (private) if it doesn't exist, and sets its description, homepage and topics.
2. Creates the labels and the eight issues, so they get numbers 1 to 8.
3. Walks [`publish-plan.tsv`](publish-plan.tsv). A `direct` step pushes commits to `main`. A `pr` step puts the step's commits on a branch, opens a pull request that closes its issue, waits for CI, squash-merges it and deletes the branch.
4. Checks that GitHub's `main` has exactly the same files as the local history, then points local `main` at it.

It is safe to stop and run again: finished steps are remembered in `.git/publish-state`.

Every commit is authored and committed as the repository owner. The script adds nothing to any commit message, pull request or issue beyond what is in this repository.

After it finishes: make the repository public, upload `brand/social/social-preview.png` as the social preview (Settings, General), and deploy (see the root README).

## How it was published

The repository went up on 3 December 2026 by walking `publish-plan.tsv` by hand rather than running the script end to end: commits were pushed with git, and the labels, issues, pull requests and squash-merges were made through the GitHub API, all as the repository owner. Every pull request waited for CI.

Two CI runs failed on the way because Zenodo answered HTTP 500 to the source download. The fix (retry with a growing wait, and cache `data/raw` in CI) went straight to `main` between two pull requests, so GitHub's history has that commit earlier than this plan does. The files are the same.

Work after that point is ordinary: an issue file in `docs/issues/`, a branch, a pull request, a squash-merge. Issue files are named by their GitHub number.

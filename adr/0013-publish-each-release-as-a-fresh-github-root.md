# 0013. Publish each release as a fresh GitHub root snapshot

- Status: Accepted
- Date: 2026-12-21

## Context

ADR 0012 keeps full development history on the NAS `origin` remote and turns
GitHub into a release snapshot mirror. It stores one snapshot commit per
release as a chain under `github/master`, with only the latest tag and release
kept on GitHub. The first snapshot, `9268874`, is the root for `opencell-v0.1.3`.

The human now wants each new release to replace the previous GitHub snapshot
with a single fresh root commit, not add another commit under the old snapshot.
GitHub should show only the newest release tree, tag and release, with no
earlier snapshot history. The NAS remains the full-history repository.

## Decision

For every release, create a root snapshot commit with the release tree and no
parent. Force-push that commit to the snapshot remote's `master`, push the
release tag explicitly to that snapshot commit, and remove the previous
release and tag there once the new release is live. Never force-push, or push
development branches or full-history tags to, the full-history NAS remote.
The NAS keeps the normal release commit and annotated tag in its history.

## Consequences

- GitHub shows one commit and one release after each release; old snapshot
  commits become unreachable there.
- GitHub may serve unreachable old commits by direct SHA until it garbage
  collects them, and old Actions runs remain in the run history.
- Each release force-updates the snapshot remote's `master`, so any accidental
  local branch tracking a GitHub clone must reset to the new root.
- The release tag on GitHub points at the snapshot commit; the tag on the NAS
  points at the full-history release commit. The tag name and version match.
- npm publishing and GitHub Pages still run from the snapshot commit and its
  tag because the tag points at the snapshot `master` tip.

## Alternatives

- Keep a linear chain of snapshot commits (ADR 0012): rejected because the
  human wants GitHub history cleared except for the current release.
- Keep full history on both remotes: rejected because the NAS holds the
  development history and GitHub is a release mirror.
- Delete the GitHub repository: rejected because npm trusted publishing,
  GitHub Actions and GitHub Pages depend on it.

## Relations

- Supersedes [ADR 0012](0012-keep-history-on-nas-and-release-snapshots-on-github.md).

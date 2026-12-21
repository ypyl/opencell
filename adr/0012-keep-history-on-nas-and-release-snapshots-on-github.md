# 0012. Keep full history on the NAS and release snapshots on GitHub

- Status: Superseded by 0013
- Date: 2026-12-20

## Context

`ypyl/opencell` on GitHub carries the development history, the release tags and
the GitHub Actions workflows that publish npm packages and deploy GitHub Pages.
The repository now also has a bare repository on the NAS at
`ssh://ypyl@192.168.0.100/volume1/git/opencell.git`, which holds the complete
history.

The human wants GitHub to show only the final code and releases, while the NAS
keeps the full development history. On 2026-12-20 GitHub `master` was replaced
with one root snapshot commit `9268874` of the `opencell-v0.1.3` tree, the
older GitHub tags and releases were removed, and `opencell-v0.1.3` was moved to
the snapshot commit. The NAS repository was unchanged and still holds all
history and the original four tags.

Publishing still runs on GitHub: the publish workflow requires a release tag to
point at `master` and publishes through npm OIDC trusted publishing; Pages
deploys on every `master` push.

## Decision

Keep the full development history on the NAS bare repository, addressed as the
local `origin` remote. Every change merges and pushes to `origin` with its
normal commits and tags.

Treat GitHub, addressed as the local `github` remote, as a release snapshot
mirror. Its `master` holds a linear chain of release snapshot commits, one per
release, starting at the current root snapshot. Only the latest release tag
stays on GitHub, pointing at its snapshot commit; older GitHub tags and
releases are removed once superseded.

To release a version, finish and push the release on the full history, create a
snapshot commit from the release tree whose parent is the current
`github/master`, push that snapshot to `github` `master`, and push the release
tag explicitly on that snapshot commit. Never push development branches, local
full-history tags, or `git push github --tags` to `github`; local tags stay on
the full-history commits.

GitHub Pages and the publish workflow keep working from the snapshot commit on
`master` and its tag. A clone that needs `git blame` across changes or the
OpenSpec archive must clone from the NAS.

## Consequences

- GitHub shows one commit per release, no development history, and only the
  latest release.
- The full trace from `git blame` to a change folder, ADR and tag remains in
  the local clone and on the NAS `origin`.
- Each release needs one extra snapshot commit and an explicit tag push to
  GitHub; an accidental tag push to `github` would restore old history.
- GitHub may serve unreachable old commits by direct SHA until it garbage
  collects them, and old Actions runs can remain.
- The local tags do not point at the same objects as the GitHub tag after a
  snapshot release; the tag name is the same and the version must match.

## Alternatives

- Keep full history on both remotes: rejected because the human wants GitHub
  limited to the final code and releases.
- Continue developing on the squashed GitHub `master`: rejected because it
  either keeps accumulating development commits on GitHub or requires
  force-pushing a new root every release.
- Delete the GitHub repository: rejected because npm provenance, GitHub
  Actions and GitHub Pages rely on it.

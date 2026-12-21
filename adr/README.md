# Architecture Decision Records

Durable decisions, numbered in order. MADR style: Status, Date, Context,
Decision, Consequences, Alternatives.

Read this index before proposing a change. If a change touches a decision here,
link it from the proposal. If it changes the decision, write a new ADR and mark
the old one Superseded.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-own-the-file-readers.md) | Own the file readers, take no parsing dependency | Accepted |
| [0002](0002-write-a-copy-never-the-original.md) | Write a new copy, never the original | Proposed |
| [0008](0008-publish-opencell-as-an-embeddable-viewer-package.md) | Publish opencell as an embeddable viewer package | Accepted |
| [0009](0009-highlight-sheet-qualified-cell-ranges.md) | Highlight sheet-qualified cell ranges in the viewer | Accepted |
| [0010](0010-github-oidc-trusted-publishing.md) | Publish opencell from GitHub Actions with OIDC | Accepted |
| [0011](0011-host-demo-on-github-pages.md) | Host the opencell demo app on GitHub Pages | Accepted |
| [0012](0012-keep-history-on-nas-and-release-snapshots-on-github.md) | Keep full history on the NAS and release snapshots on GitHub | Superseded by 0013 |
| [0013](0013-publish-each-release-as-a-fresh-github-root.md) | Publish each release as a fresh GitHub root snapshot | Proposed |

## Adding a decision

1. Copy `0000-template.md` to the next free number and a kebab-case slug, for
   example `0001-use-postgres.md`. The skeleton stays where it is: it is the next
   decision's starting point, not a record of one.
2. Fill every section. Keep it under a page. Leave the status `Proposed`: the
   gate that approves it flips it to `Accepted`, and the change that supersedes
   it flips it again. Both lines sit above the first section, and
   `scripts/gate.mjs` leaves them out of the hash, so a flip cannot invalidate an
   approval.
3. Add a row to the table above.
4. Link it from the change that introduced it, and from `AGENTS.md` when it
   changes how agents work.

An accepted ADR is never edited to say something else. A new ADR supersedes it
and both link to each other.

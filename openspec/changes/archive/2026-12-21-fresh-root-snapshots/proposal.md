# Replace the GitHub snapshot chain with a fresh root per release (L2)

## Why

ADR 0012 kept GitHub as a chain of release snapshot commits, one per release.
The human now wants GitHub to show only the newest release as one root commit:
each release should replace the prior snapshot, tag and release there, while
the NAS keeps the full development history and local tags.

## What Changes

- Write ADR 0013 to supersede ADR 0012: each release creates a fresh root
  snapshot commit, force-pushes it to GitHub `master`, pushes the tag to that
  snapshot, and removes the previous GitHub release and tag once live.
- Mark ADR 0012 as superseded and update the ADR index.
- Update `AGENTS.md` **Cutting a release** and the remotes reference in
  Project facts to the fresh-root rule.

No spec delta is needed: this changes repository delivery rules and records an
operational decision, not product behavior. The viewer and all
`workbook-viewing` requirements stay unchanged.

## Capabilities

**New Capabilities**: none.

**Modified Capabilities**: none. This is repository and release operations.

## Impact

- `adr/0012-keep-history-on-nas-and-release-snapshots-on-github.md`,
  `adr/0013-publish-each-release-as-a-fresh-github-root.md`,
  `adr/README.md`: decision record and index.
- `AGENTS.md`: snapshot release rule and remotes reference.

## Routing

0. **Does observable behavior change?** No. Product behavior, the npm package
   API and workbook-viewing requirements stay the same; repository delivery
   rules change.
1. **Can it be undone easily?** The rule text can be reverted, but a fresh root
   snapshot is a force-push of published history with deleted releases, so the
   operational consequence is not easily undone.
2. **Can a machine prove it correct?** Yes for the documents: `scripts/verify.sh`
   checks the change and product; `git ls-remote` verifies the published
   remote state.
3. **Does anything outside the change depend on it?** Yes. GitHub Actions
   publishing, GitHub Pages, npm provenance and local remote configuration
   depend on the snapshot remote topology, so this is L2.

Decision: [ADR 0013](../../adr/0013-publish-each-release-as-a-fresh-github-root.md).

## Out of scope

- Rewriting or deleting NAS history or tags.
- Changing product code, workflows or release verification.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-21
- Artifact: adr/0012-keep-history-on-nas-and-release-snapshots-on-github.md sha256:7efd7199e82d11ae528c3ba836bba57cbadc25d6caba31ac1cd1442d9013369f
- Artifact: adr/0013-publish-each-release-as-a-fresh-github-root.md sha256:5953a9bd2a8ba527dc0ee959ce7eeb3a48800895e32a55dcf79ddee04bcebebc
- Artifact: openspec/changes/fresh-root-snapshots/proposal.md sha256:4dc5314bebbb9ff825ae8320e41974695d291b2d54a4451efb039426659edc19
- Words: "Approve"


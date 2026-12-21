# Keep full history on the NAS and release snapshots on GitHub (L2)

## Why

The repository now keeps its complete development history on the NAS bare
repository, while GitHub is being cleaned to hold only the final code and
releases. On 2026-12-20 GitHub `master` was rewritten to one root snapshot
commit and only `opencell-v0.1.3` remains there, while the NAS still holds all
history and tags. Future sessions must follow that split instead of pushing
development history or local tags to GitHub.

## What Changes

- Record the remote topology and release snapshot flow in ADR 0012.
- Add the remotes to `AGENTS.md` Project facts and state the snapshot rule
  under **Cutting a release**.
- Record the cleanup evidence and the split remote fact in `REPO-FACTS.md`.
- Add the ADR row to `adr/README.md`.

No spec delta is needed: this changes repository delivery rules and records an
operational decision, not product behavior. The viewer and all
`workbook-viewing` requirements stay unchanged.

## Capabilities

**New Capabilities**: none.

**Modified Capabilities**: none. This is repository and release operations.

## Impact

- `adr/0012-keep-history-on-nas-and-release-snapshots-on-github.md`,
  `adr/README.md`: decision and index row.
- `AGENTS.md`: remotes in Project facts and the snapshot rule for releases.
- `REPO-FACTS.md`: GitHub cleanup evidence and the split remote fact.

## Routing

0. **Does observable behavior change?** No. The product API, workbook behavior
   and npm package stay the same; only repository delivery rules change.
1. **Can it be undone easily?** The rule text can be reverted in one commit,
   but the GitHub history rewrite is already published and GitHub may retain
   unreachable objects, so the decision has published consequences.
2. **Can a machine prove it correct?** The structural checks and `scripts/verify.sh`
   prove the documents and product checks stay valid; the remote rule itself is
   verified by recorded `git ls-remote` evidence and human review.
3. **Does anything outside the change depend on it?** Yes. GitHub Actions
   publishing and Pages, npm provenance, and the local remote configuration all
   depend on the split between the NAS and GitHub, so this is L2.

Decision: [ADR 0012](../../adr/0012-keep-history-on-nas-and-release-snapshots-on-github.md).

## Out of scope

- Rewriting or deleting the NAS history.
- Adding a snapshot helper script; the rule names the procedure for now.
- Changing the publish or Pages workflows.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-20
- Artifact: adr/0012-keep-history-on-nas-and-release-snapshots-on-github.md sha256:7efd7199e82d11ae528c3ba836bba57cbadc25d6caba31ac1cd1442d9013369f
- Artifact: openspec/changes/nas-origin-github-releases/proposal.md sha256:73af3db064768eb5bb6b52e2e0cbc3202870a3d51651779feeba64882ad7f672
- Words: "approve"

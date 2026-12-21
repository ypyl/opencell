# Remove reintroduced private workbook references (L0)

## Why

The earlier scrub removed private workbook names from tracked files before
publishing, but the search changes reintroduced one in `CHANGELOG.md` and in
the archived reveal-match change record. Publishing the repository would expose
that private filename again.

## What Changes

- Replace the private workbook filename in `CHANGELOG.md` and the archived
  `reveal-match-frozen-pane` proposal and tasks with neutral descriptions.
- Keep the recorded behavior and search wording unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement or behavior changes; only private references are removed.

## Impact

- `CHANGELOG.md`, `openspec/changes/archive/2026-12-17-reveal-match-frozen-pane/proposal.md`
  and its `tasks.md`.
- The archived change carries no approval block, so no hash needs recomputing.
- Historical commits still carry the old references until the history rewrite
  that precedes publishing.

## Routing

0. **Does observable behavior change?** No. Only tracked prose changes.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a tracked-file grep finds no
   reintroduced private filename and the archive verify check passes.
3. **Does anything outside the change depend on it?** No public contract or
   external system.

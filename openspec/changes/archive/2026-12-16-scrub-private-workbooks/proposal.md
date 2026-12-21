# Remove private workbook references before publishing (L0)

## Why

The repository's docs, changelog, archived changes and corpus tests name
private workbooks from previous employers, their internal sheets and tables,
and a local path into the test corpus. Publishing this repository would expose
that private information even though the workbook binaries stay outside git.

## What Changes

- Replace every private workbook filename, sheet name, table name and
  identifying cell detail in tracked docs and test comments with a neutral
  description.
- Rewrite `REPO-FACTS.md` without the local corpus path, employer details or
  private workbook names.
- Give the external corpus tests neutral fixture aliases in
  `src/test/corpus.ts`; the mapping from alias to local workbook lives in the
  external corpus folder as `.aliases.json`, never in git.
- Keep all test behavior and structural assertions, and recompute the recorded
  artifact hashes of redacted archived proposals and ADRs so the local gate
  still verifies.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Reader behavior and specs are unchanged; this only removes private
references from tests and records.

## Impact

- Tracked documentation, archived OpenSpec records, ADRs, changelog, and
  corpus test files.
- Outside the repository: a new `.aliases.json` in the fixture folder maps
  neutral ids to the local workbooks; it stays out of git.
- Historical commits still contain the old references until the history scrub
  that precedes publishing.

## Routing

0. **Does observable behavior change?** No. The viewer, readers and public API
   stay identical; corpus tests check the same behavior through neutral ids.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   product code change.
2. **Can a machine prove it correct?** Yes: tracked-file greps find none of the
   private names, the corpus tests still pass with `OPENCELL_FIXTURES` set, and
   `bash scripts/verify.sh` runs the lint, build and full test suite.
3. **Does anything outside the change depend on it?** No. No requirement or
   public contract changes; the work rests on keeping private data out of the
   public repository.

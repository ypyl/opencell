# Save edits into namespace-prefixed worksheet XML (L0)

## Why

The reader opens a workbook whose parts use namespace prefixes such as
`<x:worksheet>` and `<x:row>`, but the sheet writer looks up cells with
`getElementsByTagName('row')` and `getElementsByTagName('c')`, which only match
unprefixed qualified names. Editing such a workbook and choosing Save a copy
reports every edited cell as skipped instead of writing it.

This restores the `workbook-saving` requirement **An edited workbook can be
saved as a new file**, whose scenario "saves a workbook with an edited cell"
promises the saved copy holds the new value when read again.

## What Changes

- Match worksheet rows and cells by local name in `src/xlsx/write.ts`, so both
  unprefixed and namespace-prefixed XML parts are rewritten.
- Add an end-to-end test that saves an edit into a prefixed workbook and reads
  the saved copy back.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing saving behavior is restored for prefixed sheet parts.

## Impact

- `src/xlsx/write.ts`, `src/save.test.ts` and a `CHANGELOG.md` entry.
- No public package API change; the writer stays internal to the demo host.

## Routing

0. **Does observable behavior change?** No requirement moves: saving an edited
   cell and keeping its new value is already required; this repairs a path that
   reported the edit as skipped.
1. **Can it be undone easily?** Yes, one code commit and test with no data
   migration or contract change.
2. **Can a machine prove it correct?** Yes: the new test saves a prefixed sheet
   and reads the new value back; it fails with skipped cell before the fix.
3. **Does anything outside the change depend on it?** No public API or external
   contract.

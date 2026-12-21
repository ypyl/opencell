# Read legacy cell comments (L0)

## Why

Legacy BIFF8 workbooks store cell comments as `OBJ`/`TXO`/`CONTINUE`/`NOTE`
records. The legacy reader does not read them, so the six notes in
`ReleaseInformation_11_x_Onwards.xls`, including one on visible cell `AO1`,
produce no indicator in the viewer while LibreOffice shows them.

This restores the `workbook-viewing` requirement **A cell with a comment shows
it** for legacy workbooks. The grid already draws a note indicator and exposes
the text and author; only the BIFF reader needs to populate `Sheet.comments`.

## What Changes

- Read comment object ids, `TXO` text (including its `CONTINUE` text records),
  and `NOTE` records containing the cell position and author.
- Put each non-empty note on the legacy sheet's `comments` map keyed by its cell,
  with trimmed text and author when one is named.
- Add reader tests for a legacy note with author and text, a note split across
  continuations, and a note whose text object is missing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing comment indicator behavior is restored for legacy sheets.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: marking a cell with
   a comment and exposing its text and author is already promised; the legacy
   reader missed the BIFF records that declare the note.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: synthetic BIFF8 reader tests build
   `OBJ`/`TXO`/`CONTINUE`/`NOTE` records and assert the sheet's comment map;
   they fail before the fix and pass after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal sheet model gains its existing optional
   comments map.

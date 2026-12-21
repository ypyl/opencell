# Share one built-in number-format table across xls and xlsx (L0)

## Why

The legacy `.xls` reader and the modern `.xlsx` reader carry separate tables of
built-in Excel number formats, and they disagree. Format 14 is `mm-dd-yy` in
`src/xls/read.ts` but `m/d/yyyy` in `src/xlsx/styles.ts`, so `BigOne.xls`
displays dates as `12-10-08` in OpenCell while LibreOffice displays
`12/10/2008`. The legacy table also omits built-in indices 0, 12 and 13.

This restores the `workbook-viewing` requirement **A number shows the way the
file formats it**: the same built-in format index must mean the same thing in
both workbook formats.

## What Changes

- Move the built-in number-format table into `src/number/format.ts` as one
  shared lookup.
- Use that lookup from both `src/xlsx/styles.ts` and `src/xls/read.ts`, removing
  both local tables.
- Add a legacy reader test for built-in format 14 and assert its short date
  output.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Legacy workbooks now follow the same built-in format definitions as
modern ones.

## Impact

- `src/number/format.ts`, `src/xlsx/styles.ts`, `src/xls/read.ts` and
  `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a date cell must
   display according to the format the file selects, and the modern reader
   already mapped built-in format 14 as Excel does; the legacy reader was wrong.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a legacy cell styled with built-in
   format 14 renders `01-01-23` before the fix and `1/1/2023` after, matching
   the modern reader's table.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal built-in format lookup changes.

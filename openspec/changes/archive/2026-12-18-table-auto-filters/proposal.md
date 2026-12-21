# Read table auto-filters as sheet filter ranges (L0)

## Why

Real workbook tables carry their own `<autoFilter>` inside the table part, not
on the worksheet. The viewer currently reads only the sheet-level `<autoFilter>`,
so a sheet backed by an Excel table shows no filter controls and its rows cannot
be filtered, even though the file defines the filter. Multi-table sheets such as
`claim.xlsx`, `claim_error.xlsx` and the Draft handbook sheets exposed this.

This restores the `workbook-viewing` requirement **An auto-filter lets the user
hide rows by a column value**, whose scenarios say a sheet's auto-filter range
draws a filter control on each header cell and hides non-matching rows.

## What Changes

- Read each table's own `<autoFilter ref>` and collect it together with any
  sheet-level `<autoFilter>` as the sheet's filter ranges.
- Let the grid draw filter controls for every filter range, and let the viewer
  keep an independent active filter per range and column, so multiple tables on
  one sheet can each filter their own data rows.
- Add reader and component tests for table filters and multiple filter ranges.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing auto-filter behavior is restored for table-backed ranges and
extended to the multiple ranges a sheet can carry.

## Impact

- `src/xlsx/autofilter.ts`, `src/xlsx/tables.ts`, `src/xlsx/read.ts`,
  `src/model/types.ts`, `src/ui/Grid.tsx`, `src/ui/ViewerBody.tsx`.
- Reader and component tests in `src/xlsx/tables.test.ts` and
  `src/ui/AutoFilter.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: filtering a table
   header and hiding non-matching rows was already promised for a sheet's
   auto-filter range; the reader missed table-defined ranges.
1. **Can it be undone easily?** Yes, one commit with no data migration or
   published contract change.
2. **Can a machine prove it correct?** Yes: a table-defined auto-filter test and
   a two-table filtering test fail before the change and pass after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal sheet model gains the filter ranges.

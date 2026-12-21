# Read legacy AutoFilter ranges (L0)

## Why

Legacy BIFF8 workbooks store a sheet's AutoFilter range in the built-in
`_FilterDatabase` name plus `AUTOFILTERINFO`/`AUTOFILTER` records. The legacy
reader does not read those records, so `ReleaseInformation_11_x_Onwards.xls`
shows no filter controls on its header row while LibreOffice draws a dropdown on
each of the 48 header cells.

This restores the `workbook-viewing` requirement **An auto-filter lets the user
hide rows by a column value** for legacy workbooks. The grid and viewer already
draw controls and filter rows from `Sheet.autoFilters`; only the BIFF reader
needs to populate the range.

## What Changes

- Read the workbook's built-in `_FilterDatabase` name formula for a sheet's
  `A1:AV154` range, and mark the sheet as filtered when an `AUTOFILTERINFO`
  record with filter columns is present.
- Set `autoFilters` on the legacy sheet so the existing viewer draws filter
  controls on the header row and filters values from that range.
- Add a legacy-reader test with a synthetic BIFF8 workbook carrying the name and
  AutoFilter records.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing auto-filter behavior is restored for legacy sheets.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: filtering a sheet
   from its AutoFilter header is already promised; the legacy reader missed the
   BIFF records that declare the range.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a legacy-reader test builds a BIFF8
   workbook with the name and AutoFilter records and asserts the sheet carries
   the parsed range; it fails before the fix and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal sheet model gains an auto-filter range.

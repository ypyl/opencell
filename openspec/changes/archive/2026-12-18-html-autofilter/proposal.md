# Read HTML AutoFilter metadata (L0)

## Why

Excel HTML table exports such as `poweredby.xls` carry
`x:autofilterrange="$A$1:$F$98"` on the first header cell and `x:autofilter="all"`
on its header cells. The HTML reader ignores those attributes, so the imported
sheet has no filter control range even though the file declares one.

This restores the `workbook-viewing` requirement **An auto-filter lets the user
hide rows by a column value** for HTML table exports. The grid and viewer
already draw controls and filter rows from `Sheet.autoFilters`.

## What Changes

- Read the header row's `x:autofilterrange` attribute and mark the HTML sheet
  with that AutoFilter range when its header cells also carry `x:autofilter`.
- Add an HTML-reader test with a synthetic table carrying the AutoFilter
  attributes and a table without them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing auto-filter behavior is restored for HTML table exports.

## Impact

- `src/html/read.ts` and `src/html/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: filtering a sheet
   from its AutoFilter header is already promised; the HTML reader missed the
   export metadata that declares the range.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: an HTML-reader test builds a table
   with the AutoFilter attributes and asserts `Sheet.autoFilters`; it fails
   before the fix and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal sheet model gets the range.

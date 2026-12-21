# Legacy MULRK records write only their own cells (L0)

## Why

A legacy MULRK record packs several numeric cells between its first and last column.
The reader counted its trailing last-column field as part of a cell, so it wrote one
extra numeric cell after every packed range. Many Apache POI and LibreOffice `.xls`
files therefore gained bogus zero cells past their data, and later writes could be
overwritten; for example `12561-1.xls` had 16 extra cells and `45365-2.xls` had 652.

This is a defect against **'Every value appears at its own row and column'** from the
workbook-viewing spec: each packed cell restores its own position and no cell appears
where the file has none.

## What Changes

- Count and decode only the `(style, RK)` pairs in a MULRK record, excluding its
  trailing last-column field.
- Add a legacy reader test with a two-cell MULRK range.

## Routing

0. **Does observable behavior change?** It restores the cells and positions the file
   stores.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test and the corpus files.
3. **Does anything outside the change depend on it?** No.

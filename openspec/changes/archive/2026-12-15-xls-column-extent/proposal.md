# Legacy sheets do not stretch to 257 columns (L0)

## Why

`a small legacy sample` has 8 columns of data and one `COLINFO` record covering columns
0 to 256. The legacy reader counted every `COLINFO` key as a used column and looped the
record's sentinel 256 as a real 257th column, giving the sheet a 257-column extent. The grid's
horizontal scrollbar therefore allowed scrolling far past the data, unlike LibreOffice's 8
columns.

A sheet's used extent should come from its cells, painted cells and merges, not from whole-row
column-format records; `COLINFO` still supplies widths for columns within the sheet.

This is a defect against the sheet-extent requirement: a sheet ends where its contents end,
with the default canvas when it is empty.

## What Changes

- Ignore the non-existent 257th column in a `COLINFO` record.
- Do not let `COLINFO` column keys enlarge the sheet's used column count; keep the default
  minimum canvas and cell/painted extents.

## Routing

0. **Does observable behavior change?** It restores the sheet's extent as its contents
   define it; no requirement moves.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test with a `COLINFO` record
   spanning 0–256 and a cell in column A.
3. **Does anything outside the change depend on it?** No.

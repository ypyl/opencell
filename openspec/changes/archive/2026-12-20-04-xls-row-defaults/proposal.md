# Bound legacy row-default painting (L0)

## Why

A legacy `ROW` record can carry a default style across up to 65,536 columns.
The reader paints every column in that span into the `painted` map without
counting those cells against the cells-per-sheet limit, so a small `.xls` with
many styled rows can create over a billion map entries. This is the fourth
child of the `security-limits` goal.

## What Changes

- Clamp the painted span to the sheet's actual column count and the column
  limit, and count each newly painted cell against `LIMITS.cellsPerSheet`.
- Add a regression test with a row default spanning all 65,536 columns.

## Routing

0. **Does observable behavior change?** No requirement moves. Columns beyond
   the sheet's used width were never drawn; the existing limits requirement
   already refuses a file beyond the cell limit.
1. **Can it be undone easily?** Yes, one commit restores the prior loop.
2. **Can a machine prove it correct?** Yes, the test asserts one styled row
   paints only the sheet's columns, and `bash scripts/verify.sh` runs lint,
   build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

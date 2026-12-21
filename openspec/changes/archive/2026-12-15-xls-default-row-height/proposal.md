# Legacy sheets use their default row height (L0)

## Why

The legacy reader ignored the sheet's `DEFAULTROWHEIGHT` record and filled every row without
its own `ROW` record with the hardcoded 24px. The `.xls` samples state a default of 12.75pt
(17px) or 15pt (20px), so their empty and default rows drew taller than LibreOffice:
`a legacy sample workbook` had 606 rows at 24px instead of 17px, `a legacy export template`
all 100 rows, `a Mac-produced legacy workbook` ~100 rows per sheet, `a private legacy workbook` 99 rows, and
`a small legacy sample` the lower blank rows.

This is a defect against the cell-appearance requirement: rows draw at the row height the
file gives them.

## What Changes

- Read the sheet's `DEFAULTROWHEIGHT` record and use its height as the fallback for rows
  without a `ROW` record.

## Routing

0. **Does observable behavior change?** It restores the row heights the legacy file states.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test with a
   `DEFAULTROWHEIGHT` record and no row record.
3. **Does anything outside the change depend on it?** No.

# Follow relative cell references in conditional rules (L0)

## Why

`conditional_formatting_multiple_ranges.xlsx` has a cell-is rule comparing
against formula `B2` across `A1:A2 A3:B4 D1:G5`. LibreOffice resolves the
relative reference against the first range's top-left cell for each cell, so
`D1`, `B3`, `D3`, `A4` and `B4` draw red. OpenCell resolves `B2` once to `20`
and applies that constant everywhere, so no cell matches.

This restores the `workbook-viewing` requirement **A rule that compares a value
styles the cells it matches**: the comparison against another cell's value
follows the relative reference each cell's rule states.

## What Changes

- Keep whether a reference's row and column are absolute (`$`) when reading a
  conditional cell reference.
- Resolve each relative reference against the rule's first range top-left for
  every cell the rule covers, storing the per-cell referenced value while
  keeping the existing absolute-reference resolution.
- Add a reader test for the multi-range relative-reference rule and keep the
  same-sheet and cross-sheet absolute-reference tests passing.

## Routing

0. **Does observable behavior change?** No requirement moves: a cell-is rule
   already compares cells against another cell's value; relative references now
   follow the formula's relative offset instead of freezing one value.
1. **Can it be undone easily?** Yes. One commit restores global reference
   resolution.
2. **Can a machine prove it correct?** Yes. The reader test asserts the five
   cells LibreOffice fills, and checks cells that do not satisfy the relative
   comparison.
3. **Does anything outside the change depend on it?** No package API or external
   system; the contract is the existing `workbook-viewing` requirement.

# A dashed, dotted or double border draws that way (L0)

## Why

A border has a line style as well as a width and a colour: thin, medium and thick are widths
the reader already draws, but dashed, dotted and double all come out solid. A box drawn with
a dashed rule is a different mark from a solid one: it means "provisional" in most sheets.

The corpus uses it in `a private workbook` (12 borders), `a private sample workbook` (6) and
a private workbook (2).

This is a defect against the requirement that a cell draws the borders the file sets.

## What Changes

- A border whose style is dashed, dotted or double draws with that line style; widths stay
  as they are.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a cell with a dashed border draws a dashed
   border, a dotted one dotted, a double one double.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/model/style.ts` carries the line style on a border side; both readers fill it; the
  grid draws it. `CHANGELOG.md` gains a clause.

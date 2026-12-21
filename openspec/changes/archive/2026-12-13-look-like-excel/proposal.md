# A sheet looks like the workbook it came from (L1)

## Why

The reader shows values and nothing else, so a workbook arrives as a black and
white table. A date shows `45672`, a total loses its currency, a heading loses its
weight, and a column loses the width the author gave it. Until the appearance
comes through, the product cannot be compared with the file it opened.

## What Changes

- A cell keeps the appearance the file gives it: weight, italic, underline,
  strikethrough, size, text colour, background fill, borders, and its alignment.
- A number shows the way the file formats it: decimals, thousands separators,
  percentages, currency, and dates and times. A format the product does not
  understand shows the stored value instead of nothing.
- Column widths and row heights come from the file.
- Wrapped text wraps inside its cell and its row grows to fit.
- A workbook whose appearance cannot be resolved still opens. The appearance
  falls back to the default; the data never disappears.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the cells it already shows now carry the appearance the
  file gives them, and numbers show formatted.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains four requirements and their
  scenarios at archive.
- The model gains a resolved style per distinct appearance. Cells share one
  entry, so a four million cell sheet does not carry four million objects.
- A number formatter becomes its own module, because it is the one piece that is
  pure and can be tested without a workbook.
- The grid draws what the model resolved: fills, borders, alignment, padding,
  wrapped text.
- `README.md` loses the line that says a date shows a serial number.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. The same cells draw differently and
   a number shows a different string. It extends `workbook-viewing`; no new
   capability appears.
1. **Can it be undone easily?** Yes. One commit removes the style resolution and
   the grid falls back to the default appearance.
2. **Can a machine prove it correct?** Yes, on two levels. A test with a
   hand-built workbook asserts the exact resolved appearance and the exact display
   string, and a corpus test asserts that a real file yields many distinct styles
   and that its dates stop being serial numbers. A pixel comparison is not
   needed for either.
3. **Does anything outside the change depend on it?** No. The style shape is
   internal and lives in `design.md`.

## Out of scope

- Merged ranges and frozen panes, which are the next change.
- Conditional formatting, charts, images, and data validation.
- Rich text inside one cell: a cell shows its runs joined, in the cell's own
  weight and colour.
- Exact fidelity for accounting formats, which pad with spaces to line up a
  currency symbol. They show the number and the symbol without the padding.
- Fonts that the machine does not have. The file names a family; the browser
  substitutes when it is absent.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/look-like-excel/specs/workbook-viewing/spec.md sha256:75e86ace7bc281b8a97ddbeb3b1977b711d29f065a18fcc181f34c35ffced4fc
- Artifact: openspec/changes/look-like-excel/proposal.md sha256:72ab042e85090cd17f534f486cd83bd3d016d0c037d79fb5a59af614a06f406e
- Words: "(none)"

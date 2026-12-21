# Design

## Public prop and parsing

`OpencellViewerProps` gains `highlights?: string[]`. The demo keeps passing only `file`; the
prop flows through `OpencellViewer` and `ViewerFrame` into `ViewerBody` without changing the
demo save context.

Add `src/ui/highlights.ts` with pure functions:

- `parseHighlight(input: string): HighlightRange | null` splits at the last `!` (a quoted
  sheet name may contain `!`), accepts a bare or quoted sheet token (double single quotes
  inside a quoted name unescape), and parses `A1` or `A1:B2` with optional `$` markers. A
  single cell is a one-cell rectangle; reversed corners normalize; non-positive row or
  column, empty names and anything else returns `null`. Large numeric tokens beyond safe
  bounds are rejected rather than converted to infinity.
- `resolveHighlights(highlights, sheets)` parses the input strings, filters to visible sheets
  by case-insensitive name, clips each rectangle to the sheet's row and column counts, drops
  empty overlaps, and keeps input order so the first valid range is known. It returns
  per-sheet rectangles plus the first valid range. Sheet matching uses a lowered name lookup
  built from `sheets`.
- Content comparison uses `JSON.stringify` of the input array so a host passing a freshly
  allocated array with the same strings does not refocus; a changed list does.

The parser is the only place range strings are interpreted. Ranges are kept as rectangles,
not expanded to a cell set; `Grid` checks whether each drawn cell (and merged range) lies
inside any current-sheet rectangle.

## Grid overlay

`Grid` receives optional `highlights` rectangles for the current sheet and an optional
one-shot `focus` request. For a drawn cell, `highlighted` is true when any rectangle contains
its row and column. The cell keeps its normal style and adds an inset tint (for example a
translucent yellow box-shadow) plus `data-highlighted="true"` for tests. Merged cells use the
same check against the merge rectangle; highlighted cells remain editable because the tint
is painted below content and the existing selection/editor layers stay above it. Selection
marker stays above the highlight and keeps its blue border.

## Focus and sheet switching

`ViewerBody` computes the resolved ranges from the current workbook's visible sheets and
`highlights` content. For focus, handled state records the `workbookVersion` plus highlights
contents key. When that key changes and the first valid range exists, switch the active
sheet to that range's sheet if needed; once the target sheet is current, pass the first range
as a focus request to `Grid`. `Grid` handles the request once: selects the top-left cell via
the existing controlled/uncontrolled selection path and reveals it using the existing scroll
offset calculation; it then calls a handled callback so the request is not repeated. A tab
switch alone does not change the focus key, so it shows the new sheet's highlights without
moving selection or scrolling to a range. A new workbook increments the existing load
state's `workbookVersion`, which reapplies the request after it loads. An empty or absent
list clears the ranges and resets the handled key without requesting focus.

To keep the one-shot coordination out of render effects, `ViewerBody` passes a focus request
derived from the resolved first range plus the applied key, and the grid reports handling
back; no model or reader state changes.

## Tests

- `src/ui/highlights.test.ts` covers parsing single cells, ranges, quoted and spaced sheet
  names, `$` markers, reversed ranges, missing sheet names, bad coordinates and sheet
  clipping/filtering.
- `src/ui/Highlights.test.tsx` adds the delta scenario tests: range highlighting, ranges on
  several sheets, quoted sheet names, ignored unqualified and unknown-sheet ranges, clearing,
  editability, switching to the first range's sheet and selecting its top-left cell, scroll
  into view for a far range, no refocus on repeated contents, no selection move on clear, and
  tab-switch sheet ownership.
- `src/package.test.ts` keeps checking that the package entry exports only the viewer;
  generated `dist/ui/OpencellViewer.d.ts` includes the optional prop and stays NodeNext
  self-contained.
- `README.md` shows the `highlights` prop with sheet-qualified ranges and documents the
  ignored cases; `CHANGELOG.md` gains one entry under `## Unreleased`.

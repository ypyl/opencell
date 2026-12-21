# Design

## Context

Modern `.xlsx` sheets carry `<autoFilter ref="A1:Z12"/>` (sometimes with
`filterColumn` children) outside `<sheetData>`. The grid virtualizer reads
`sheet.hiddenRows`; the viewer owns the active sheet and edits. CloudWatch
sheets define the range with no active criteria.

## Goals / Non-Goals

**Goals:**

- Parse the auto-filter rectangle and expose it on `Sheet` as an optional
  `autoFilter?: MergeRange`.
- Draw a compact filter button in each header cell of the rectangle.
- Offer the distinct displayed values of the clicked column and filter the
  sheet's data rows by equality to the chosen value; All clears it.

**Non-Goals:**

- Saving filter changes to the file, parsing pre-saved criteria/custom filters,
  sorting, multi-column compound filters, legacy `.xls` auto-filters, and
  filter icons in frozen/non-frozen duplicated headers beyond the drawn header
  cell.

## Decisions

- **Model as optional range.** Add `autoFilter?: MergeRange` (1-based corners)
  to `Sheet`; `src/xlsx/autofilter.ts` reads the sheet's `autoFilter` element,
  parses its `ref`, and ignores malformed refs. A sheet without it stays
  unchanged.
- **Viewer-owned filter state.** `ViewerBody` holds `{ column, value } | null`
  for the active filter and a sequence key for the opened menu. The sorted
  distinct values for the column come from its data rows' displayed text
  (falling back to an edit), excluding the header row. While a filter is
  active, `ViewerBody` passes Grid a derived sheet whose `hiddenRows` includes
  matching-hidden data rows in the range; header and rows outside the range
  remain.
- **Header button and value menu.** Grid accepts `onFilterColumn(column)` and
  `filterColumn` and renders a small button labelled `Filter column <letter>`
  at the right of each header cell `(r1, c)` in the filter range. ViewerBody
  renders a native `<select aria-label="Filter values">` in the top bar while a
  column is open, with `All` plus distinct values; choosing updates or clears
  the filter. Switching sheets or workbooks clears the open filter menu and
  filter state.

## Risks / Trade-offs

- **Filtering by displayed text** means two different underlying numbers that
  format identically filter together; that matches what the reader sees.
- **Hidden rows collapse in the grid** without remapping row numbers, so
  filtered rows leave their original row numbers as gaps, matching the grid's
  existing hidden-row behavior.
- **Pre-saved filter criteria** are not replayed; the file's full data shows
  until the user picks a filter in the viewer.

# Design

## Context

The viewer already receives a search-adjacent feature: `highlights` on
`OpencellViewer` resolves sheet-qualified ranges in `src/ui/highlights.ts`,
`ViewerBody` tracks the active sheet and the focus request, and `Grid` draws
the rectangles with `HIGHLIGHT_STYLE` and `data-highlighted`. The model keeps
each cell's displayed text in `sheet.cells`, while in-memory edits live in
`useViewerState.edits` (only the active sheet's map is exposed today as
`sheetEdits`). The selected cell, tab switching and scroll reveal are already
owned by `ViewerState` and `Grid`.

## Goals / Non-Goals

**Goals:**

- Search visible sheets from a field inside the viewer, with no host prop or
  public declaration change.
- Highlight matches, distinguish the current match, count them, and step
  through them across sheets within the existing selection and scroll behavior.
- Keep host `highlights` working alongside search and restore them when the
  search ends.

**Non-Goals:**

- Find and replace, regular expressions, whole-word or case-sensitive options.
- Searching formulas, hidden sheets, hidden rows or columns, or drawing a
  separate marker inside a cell's text.
- Persisting search state across workbooks, or adding a public search API.

## Decisions

- **A pure matcher in `src/ui/search.ts`.** `findMatches(sheets, edits, query)`
  takes the visible sheets, the edit map and the query and returns ordered
  matches `{ sheet, row, column }`. It scans each visible sheet in sheet order,
  merging `sheet.cells` keys with that sheet's edit keys, comparing
  lower-cased displayed values, skipping hidden rows and columns, and sorting
  by row then column. Editing an empty cell therefore becomes searchable
  without a separate path. A component-level `useMemo` runs it only for a
  non-empty query. A `shortcut:` comment records that the scan walks populated
  cells on each query change and names the upgrade trigger: build a per-sheet
  index when a workbook becomes large enough to lag.
  Alternative: build an index when a workbook opens. Rejected because most
  opened workbooks are never searched and opening is already the expensive
  path.
- **Search state lives in `ViewerBody`.** `query` and `activeIndex` are local,
  and an effect resets them whenever `workbook` changes. `edits` is added to
  the value returned by `useViewerState` so search can see edits on every
  sheet, while `sheetEdits` stays for the active sheet's rendering. The
  current match is clamped or absent when matches change; typing a query resets
  the current match to the first match.
- **Navigation reuses the existing focus request.** The current match is
  passed to `Grid` as a one-shot focus keyed by workbook, query, match position
  and cell, so changing query or stepping re-selects and scrolls the cell, and
  switching sheet activates the match's sheet in an effect before the newly
  mounted grid receives the focus. When search has a current match, its focus
  takes priority over a pending host-highlight focus; host highlights remain
  drawn.
- **Grid takes search matches as a separate prop.** `searchMatches` and
  `currentSearchMatch` are rendered as `data-search-match` /
  `data-search-current` attributes with a search highlight style distinct from
  `HIGHLIGHT_STYLE`. They are applied after host highlight styles, so the
  current match reads more strongly while both coexist. Clearing the query
  removes the search props and leaves host highlight rectangles untouched.
  Merged cells are marked when their anchor is a match.
- **A compact find bar in the viewer's top row.** A native labelled input
  ("Find"), Previous and Next buttons, and a count that reads "n of m" or "No
  matches" when the query is non-empty. Enter and Shift+Enter step forward and
  back from the field; Escape clears it. The field is disabled or inert when
  no workbook is open, and the state resets with the workbook.

## Risks / Trade-offs

- **A large workbook scanned on every keystroke** -> the scan is limited to
  populated cells and visible sheets, guarded by a `shortcut:` trigger; the
  first benchmark with a large workbook can replace it with an index.
- **Edited cells changing matches while a search is active** -> matches are
  derived from current edits, and the current index is clamped when the result
  list shrinks.
- **Focus races with host highlights** -> search focus wins only while a
  current match exists, and clearing search releases the focus without
  re-triggering the host highlight's one-shot focus.

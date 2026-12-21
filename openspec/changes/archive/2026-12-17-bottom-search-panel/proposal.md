# Put the Find bar in a bottom panel under the sheet tabs (L0)

## Why

The Find box sits in the top name-and-value row beside the selected cell's value, so it reads
like a property of that one cell even though it searches the whole workbook. It also competes
for width with the cell value bar. Find belongs in its own panel outside the cell-value row.

## What Changes

- Move the Find input, match count and previous/next buttons out of the top name-and-value
  row into a separate compact panel under the sheet tabs and zoom controls.
- Keep the top row for the selected cell: its coordinate, value bar, and filter or validation
  controls.
- Search behavior, labels, match stepping, highlighting, clearing, and workbook switching stay
  unchanged; the Find controls stretch across the new panel.

## Capabilities

None: a chrome layout move. The `workbook-viewing` search requirements stay intact, including
finding cells by displayed text, highlighting matches, navigating matches and ending search
cleanly.

## Impact

- `src/ui/ViewerBody.tsx` moves the search controls below `bottom-bar` and adds the
  `search-panel` row.
- Layout assertions in `src/App.test.tsx` move from the top bar test to the new bottom panel.
- `CHANGELOG.md` gains an Unreleased line. No reader, model, public API or save behavior changes.

## Routing

0. **Does observable behavior change?** No requirement moves: search still finds the same
   cells with the same count, stepping, highlights and clearing; only the chrome location of
   the Find controls changes, as a layout change.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a DOM layout test asserts the search panel is
   directly under the sheet-tab bar, the top row no longer owns the Find controls, and the
   existing search tests still pass; a browser check confirms the panel's position and search.
3. **Does anything outside the change depend on it?** No. No requirement, contract, package
   export, or dependency changes.

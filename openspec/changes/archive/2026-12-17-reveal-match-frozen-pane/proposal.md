# Bring a cross-sheet search match with frozen panes into view (L0)

## Why

Searching a workbook that freezes columns and a header row reports `2 of 5` with the second
match selected in the cell bar, but the grid stays at row 1 and never draws or highlights it.
The second match is on another sheet, which freezes columns A-C and row 1, and that sheet's body pane is
only a sliver of the window.

The sheet's virtualizer writes its remembered zero scroll offset after the search focus has
scrolled the new sheet, so the reveal is lost. The existing search requirement already promises
that the current match is selected and brought into view when a search switches sheets.

## What Changes

- When a focused cell or search match scrolls the grid, reapply that reveal in a microtask if
  the scroll position was reset while the sheet mounted.
- Add a regression test with frozen columns and rows and a match on another sheet, plus a
  browser check on a workbook that freezes columns and its header row.
- Search matching, highlight styles, sheet switching and all other grid behavior stay the same.

## Capabilities

None: this restores the `workbook-viewing` requirement **Search navigates its matches**, whose
scenario "scrolls the current match into view" and "switches sheets to reveal a match on
another sheet" already promise this behavior.

## Impact

- `src/ui/Grid.tsx` reapplies the revealed scroll position once if it moved before the
  virtualizer settled.
- `src/ui/Search.test.tsx` gains a StrictMode regression test that emulates browser
  `Element.scrollTo` and checks the cross-sheet match is scrolled to and drawn as current.
- `CHANGELOG.md` gains an Unreleased line. No reader, model, saving or package API changes.

## Routing

0. **Does observable behavior change?** No requirement moves: finding the current match,
   switching to its sheet, selecting it, bringing it into view and highlighting it are already
   required; the change repairs that path.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: the new test fails with scrollTop 0 and no drawn
   match before the fix, passes after; the browser check shows the match scrolled into view and
   highlighted; the full suite covers existing search and grid behavior.
3. **Does anything outside the change depend on it?** No public contract or external system.

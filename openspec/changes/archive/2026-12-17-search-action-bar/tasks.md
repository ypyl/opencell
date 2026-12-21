# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with a
test whose title contains the scenario name.

- [x] 1.1 Replace the permanent search panel with the search toggle button after the zoom
  controls and the Mantine `ActionBar` carrying the query field, magnifier run button, count,
  previous/next match buttons and close control; wire toggle, Escape, close, first-match
  magnifier and workbook-change clearing. Verified by: the search scenarios in
  `src/ui/Search.test.tsx` and the layout assertion in `src/App.test.tsx`.
- [x] 1.2 Update the existing search test helpers to open the bar, add the new action-bar
  scenarios, and update the viewer chrome test. Verified by: `src/ui/Search.test.tsx`,
  `src/App.test.tsx`, `src/ui/OpencellViewer.test.tsx`.
- [x] 1.3 Add the Unreleased `CHANGELOG.md` line and run `bash scripts/verify.sh`.
- [x] 1.4 Check in the browser that the search button sits after zoom, opens and closes the
  floating action bar, the magnifier runs the query, the arrows step matches, and Escape and
  the close control clear it.

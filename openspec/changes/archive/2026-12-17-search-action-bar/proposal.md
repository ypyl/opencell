# Search lives in a toggled action bar above the sheet bar (L1)

## Why

The Find field now occupies a permanent bar under the sheet tabs whichever way the user is
working. It takes room from the grid even when nobody is searching, and the search controls
still look like part of the viewer instead of a temporary tool.

The user wants search to behave like Mantine's ActionBar: a search button at the right end of
the sheet bar, after the zoom controls, opens a floating rounded bar with the query field, a
magnifier button that runs the query, previous/next match arrows and a close control. Pressing
the search button again closes it.

## What Changes

- Remove the permanent bottom search panel.
- Add a search button after the zoom buttons in the sheet bar; it opens and closes a floating
  search bar.
- The floating bar carries the query field, a magnifier button that runs the query from its
  first match, previous/next match buttons, the match count and a close button; Escape also
  closes it.
- Closing the bar clears the query, current match, count and highlights. Opening another
  workbook closes the bar and clears the search. Existing search matching, highlights,
  navigation, editing and sheet switching stay as they are.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: adds requirements that search controls stay hidden until a search button
  beside the zoom controls opens a floating search bar with the magnifier and match controls,
  and that closing the bar or opening another workbook clears the search.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains two requirements and five scenarios.
- `src/ui/ViewerBody.tsx` uses Mantine `ActionBar` (already in the installed `@mantine/core`,
  no new dependency) and a search toggle button in the sheet bar.
- Search tests open the bar through the button where needed; app layout assertions cover the
  search button's place after zoom, the hidden initial state and closing behavior.
- `CHANGELOG.md` gains a line. Readers, model, saving and package exports are unchanged.

## Routing

0. **Does observable behavior change?** Yes: search controls are hidden until the new search
   button opens the floating bar; the magnifier re-runs the query; closing the bar or opening
   another workbook closes and clears it.
1. **Can it be undone easily?** Yes, one commit and no data change.
2. **Can a machine prove it correct?** Yes: tests open and close the bar from the button, run
   the query from the magnifier, check Escape and close control, check clearing and workbook
   replacement, and keep the existing search behavior suite; a browser check confirms the
   floating bar's appearance and position.
3. **Does anything outside the change depend on it?** No public contract or external system;
   only the product spec gains the new search-bar behavior with this change.

## Out of scope

- Changing the search matching rules, highlight colours or sheet-switching behavior.
- Adding a new icon or UI dependency; icons are inline SVG.
- Persisting search text while the bar is closed.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-17
- Artifact: openspec/changes/search-action-bar/specs/workbook-viewing/spec.md sha256:b3b50eece7971176c31eda1e73084722cfe72caadab8a932834d3f1778150daf
- Artifact: openspec/changes/search-action-bar/proposal.md sha256:1d08f181353b7d3a70cff9d8305fe5f229f17f4bf2dff27d2d64667129ddec46
- Words: ""

# Design

## Where it lives

`src/ui/ViewerBody.tsx` owns the search state and chrome. Remove the permanent `search-panel`
under `bottom-bar` and add a search toggle button at the right end of `bottom-bar`, after
`zoom-controls`, separated by the same border as the zoom group. Use an inline SVG magnifier so
no icon dependency is added. The button has `aria-label="Search"`, `aria-pressed`, and
`data-testid="search-toggle"`.

`searchOpen` is local state beside the existing `search` state. The sheet bar toggle opens and
closes it; Escape and the bar's close button call the same close path. Closing clears the query
and active match through `updateSearch` and then closes the bar. An effect resets `searchOpen`
to false whenever the workbook reference changes, matching the existing query reset on a new
workbook.

## Floating bar

Use Mantine 9's `ActionBar` from `@mantine/core`, already installed:

- `opened={searchOpen}`, `onClose={closeSearch}`, `closeOnEscape`
- default portal is kept so it floats above the app chrome with Mantine's modal z-index.
- `position={{ bottom: 44, left: 0, right: 0 }}` lifts the default fixed bottom bar clear of
  the 32 px sheet tab bar.
- `radius="md"`, `shadow="md"`, `withBorder` (default) and `aria-label="Search"` match the
  rounded bordered bar in Mantine's ActionBar reference.
- `styles={{ root: { width: 'min(520px, calc(100vw - 32px))' } }}` keeps the input row usable
  on narrow viewports while centered with the built-in `margin-inline: auto`.
- Children: a flex `search-controls` group holding the query input (labeled `Find`),
  magnifier button (`Run search`), count text (`data-testid="search-count"`), previous/next
  arrow buttons (`Previous match`, `Next match`); `ActionBar.Divider`; and
  `ActionBar.CloseButton` (`Close search`). Keep the existing `SEARCH_INPUT` and
  `SEARCH_BUTTON` styles and the existing `aria-label="Find"` so the search test helpers only
  need to open the bar first.

The magnifier runs `updateSearch({ query, activeMatch: 0 })` (resets to the first match) and
focuses the input; an empty query simply focuses the field. On opening the bar, focus the
query input so typing starts immediately. Use a ref with an effect after `searchOpen` turns
true (the bar is portaled and transitioned).

## Tests

- `src/ui/Search.test.tsx`: update the `find`/`typeQuery` helpers to open the bar through the
  search button when it is closed, so all existing search behavior scenarios keep running
  through the new UI. Add scenarios for the hidden initial state, opening from the button,
  the magnifier resetting to the first match, closing via toggle, close button and Escape
  clearing the search, and another workbook closing the bar.
- `src/App.test.tsx`: replace the bottom-panel assertion with the search button sitting after
  the zoom controls and the action bar appearing when the button is clicked.
- `src/ui/OpencellViewer.test.tsx`: keep the bottom-bar/zoom check and assert the search button
  is part of the sheet bar; the empty state still shows no search controls.

The browser check opens a workbook, checks the button's position, opens the Mantine ActionBar,
runs a query and steps it with the arrows, closes it by toggle/close/Escape and confirms the
highlighting clears.

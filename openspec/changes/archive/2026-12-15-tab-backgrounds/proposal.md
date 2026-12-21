# Coloured tabs fill their background and underline only when selected (L0)

## Why

LibreOffice draws an unselected sheet tab with its tab colour as the tab's background and a
contrasting label; the active tab stays neutral. This product drew the tab colour only as a
short underline on every coloured tab, selected or not, so a sheet's colour was harder to
pick out and the selected tab was not the only one carrying the underline style.

## What Changes

- An unselected tab with a tab colour gets that colour as its background and a readable
  label colour.
- The underline style is drawn only on the selected tab.
- A tab without a tab colour stays plain chrome.

This is restyling: the requirement "A sheet tab shows the colour the file gives it" does not
move.

## Routing

0. **Does observable behavior change?** No requirement moves; the tab colour is still drawn,
   now as a fill on unselected tabs and the existing underline on the selected tab.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: App tests check the selected tab has the colour
   marker and no fill, and an unselected coloured tab has the fill and no marker.
3. **Does anything outside the change depend on it?** No.

# The sheet tab strip is short like LibreOffice's (L0)

## Why

The Mantine tab bar is about 41 pixels high because each tab carries 10 pixels of vertical
padding and 14 pixel type plus the colour marker. LibreOffice's sheet tab strip is a thin
bar close to 22 pixels high. The taller bar eats grid height and looks unlike the reference.

## What Changes

- Tabs use compact vertical padding, 11 pixel type and a 2 pixel colour marker, bringing
  the tab strip and its zoom controls down to about 22 pixels high.

This is restyling; the tab colour and selection requirements do not move.

## Routing

0. **Does observable behavior change?** No requirement moves; tabs keep their colours,
   square corners and selection behaviour.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: an App test checks the tab's inline compact
   padding and type size.
3. **Does anything outside the change depend on it?** No.

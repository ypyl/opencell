# Sheet tabs have square corners (L0)

## Why

The Mantine tab strip defaults to rounded upper corners on every tab, which leaves notches
between the coloured tabs and does not match LibreOffice's flat rectangular sheet tabs.

## What Changes

- The sheet tab strip sets its tab radius to zero, so both coloured and plain tabs are
  square-cornered.

This is restyling; the tab-colour requirement does not move.

## Routing

0. **Does observable behavior change?** No requirement moves; the tabs keep their colours
   and selection behaviour.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: an App test checks the tab strip sets the tab
   radius to zero.
3. **Does anything outside the change depend on it?** No.

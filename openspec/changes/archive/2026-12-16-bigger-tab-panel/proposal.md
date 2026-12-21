# Make the sheet tab bar larger (L0)

## Why

The sheet tabs and the bar that carries them are compact and hard to hit. The
reader wants the tab panel about 1.3 times taller with larger tabs and matching
zoom controls.

## What Changes

- Raise the bottom sheet-tab bar to 32px and increase tab padding, font size
  and the selected-tab colour underline proportionally.
- Enlarge the zoom controls to match the taller bar.
- Keep every tab behavior, tab colour, protected lock, scroller and zoom
  behavior as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a chrome sizing change; no requirement moves.

## Impact

- `src/ui/ViewerBody.tsx` and the tab sizing assertion in `src/App.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry.

## Routing

0. **Does observable behavior change?** No: only the tab bar and its controls
   are larger; tab switching, colors, locks and zoom are unchanged.
1. **Can it be undone easily?** Yes, in one commit, with no data or contract
   change.
2. **Can a machine prove it correct?** Yes: the existing tab tests assert the
   new size; lint, build and all tests pass.
3. **Does anything outside the change depend on it?** No. No requirement or
   public contract changes; the work rests on keeping the tab behavior intact.

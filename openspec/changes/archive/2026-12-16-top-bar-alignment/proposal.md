# Align the top bar controls and let Find fill the space (L0)

## Why

When a selected cell's value bar expands to several lines, the cell coordinate
and the Find bar sit vertically centred in the tall row, away from the top of
the value. The Find field is also fixed at 150px and leaves unused space beside
it.

## What Changes

- Align the cell coordinate and the Find bar to the top of the name-and-value
  row, keeping the coordinate aligned with a collapsed value bar.
- Let the Find controls share the row's free width and stretch the Find input
  to fill the space they receive.
- Keep search behavior, value bar behavior, validation and filter controls,
  and all cell and tab behavior unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a chrome layout change; no requirement moves.

## Impact

- `src/ui/ViewerBody.tsx` and a layout assertion in `src/App.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry.

## Routing

0. **Does observable behavior change?** No: the coordinate and Find bar move
   and the input grows; search, editing and navigation behave as before.
1. **Can it be undone easily?** Yes, in one commit, with no data or contract
   change.
2. **Can a machine prove it correct?** Yes: a layout test asserts the top
   alignment and the growing Find controls and input; the full test, lint and
   build pass and the browser shows the rendered positions and widths.
3. **Does anything outside the change depend on it?** No. No requirement or
   public contract changes; the work rests on keeping the existing chrome and
   search behavior intact.

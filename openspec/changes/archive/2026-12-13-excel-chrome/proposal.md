# The selected cell is named and its value is readable (L1)

## Why

A cell too narrow for its text is clipped, which is what Excel does, but Excel gives you
two ways to read it that this product does not: the box that names the selected cell, and
the bar that shows its whole value. Without them a clipped cell is unreadable, and the
only way to see a long value is to widen the column, which this product cannot do.

The sheet tabs also sit above the grid, which is not where anyone looks for them.

## What Changes

- A bar above the grid names the selected cell, as `B3`, and shows the whole value of
  that cell, however narrow the cell is.
- The name and the value follow the selection as it moves, by click or by arrow key.
- The value bar shows an edit as it is typed, so a long value can be read while it is
  being written.
- The sheet tabs move below the grid.

## Capabilities

### Modified Capabilities

- `cell-editing`: the selection is now named and its value readable outside the cell, and
  the sheet tabs sit below the grid.

## Impact

- `openspec/specs/cell-editing/spec.md` gains two requirements and six scenarios at
  archive.
- The grid takes its selection from the application rather than holding it, so the bar
  and the grid cannot disagree.
- `CHANGELOG.md` gains an entry.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. A bar appears, and the tabs move.
1. **Can it be undone easily?** Yes. One commit removes the bar and puts the tabs back.
2. **Can a machine prove it correct?** Yes. A test opens a workbook, selects a cell whose
   text is wider than its column, and reads the name and the value from the bar.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Typing into the value bar to change a cell. It reads; editing stays in the cell.
- Showing a formula's text in the bar. The model keeps only whether a cell is a formula,
  not the formula itself, which is a reader change of its own.
- Autofit, wrap toggle, or any other ribbon control.
- A toolbar. The product has one button and needs no ribbon.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/excel-chrome/specs/cell-editing/spec.md sha256:5c815b5c562f5dece789fd63cb09458de105d372e51c76bfb076fa16188cafc4
- Artifact: openspec/changes/excel-chrome/proposal.md sha256:02b81dd86c3b6525201dea40e6f776b543bf3084f344479aee74ab5aa76ca823
- Words: "(none)"
# A user edits a cell (L1)

## Why

The product is described as a viewer and light editor, and until now it only views.
A workbook that cannot accept a correction is a printout. Editing is also the change
that proves the model can be layered: the file is not modified, so the edit lives in
memory beside it.

## What Changes

- A cell is selected by clicking it, and the selection is visible.
- The arrow keys move the selection, and a cell moved to is scrolled into view.
- Typing replaces the value of the selected cell; Enter and Tab commit it and move on.
- Escape cancels an edit and leaves the old value.
- A cell that holds a formula cannot be edited, because the product cannot
  recalculate it and a value that disagrees with its formula is worse than none.
- Edits live in memory. The file on disk is not touched, and there is no save.

## Capabilities

### New Capabilities

- `cell-editing`: choosing a cell, changing its value, and committing or cancelling
  the change.

## Impact

- A new capability spec at `openspec/specs/cell-editing/spec.md`.
- The model gains one flag: whether a cell came from a formula.
- The grid gains a selection outline, a keyboard handler, and an editor positioned
  over the selected cell.
- The application holds the edits beside the workbook rather than in it, so the
  parsed sheet stays a copy of the file.
- `README.md` and `CHANGELOG.md` move editing from "not yet" to done.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. A user can change a value and see it.
   It is a new capability, `cell-editing`.
1. **Can it be undone easily?** Yes. One commit removes the selection and the
   editor; nothing is stored anywhere.
2. **Can a machine prove it correct?** Yes. Selecting, typing, committing,
   cancelling and refusing a formula are all driven from a test with keyboard and
   pointer events, and the resulting text is read back from the page.
3. **Does anything outside the change depend on it?** No. The edit shape is
   internal and lives in `design.md`.

## Out of scope

- Saving. Writing a workbook is a separate decision with its own evidence, because
  a wrong write destroys formatting silently.
- Recalculation of any kind, which is why a formula cell is read only.
- Copy and paste, undo, fill, and multi-cell selection.
- Editing a merged range beyond its first cell.
- Number parsing: an edit stores the text the user typed and shows it as typed.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/edit-a-cell/specs/cell-editing/spec.md sha256:d8b0fbc7a56b601ff4b5bc1681664dcadce85b04d556c84630ac8542ca874425
- Artifact: openspec/changes/edit-a-cell/proposal.md sha256:783384a082bb9ae94e566f32dcd2d6f104a3564c0732aa9fd57dfa5fe3e5f61c
- Words: "(none)"
# Hidden rows and columns stay hidden (L1)

## Why

A workbook hides a row when it holds scratch work, a column when it is a lookup
key. The reader draws both, so a sheet shows numbers its author deliberately took
out of view, and the row numbers no longer match what Excel prints. That is the
kind of wrongness that makes a viewer untrusted.

## What Changes

- A row or column the file marks hidden is not drawn.
- The rows and columns that remain keep their own numbers and letters, so the gap
  a hidden row leaves is visible in the row header.
- Works in both formats, which each declare it differently.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the grid now honours the rows and columns a file hides.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains two requirements and three
  scenarios at archive.
- The model gains the hidden rows and columns a sheet declares.
- Both readers report them; the grid draws a hidden row or column at no size and
  skips it.
- `CHANGELOG.md` gains an entry.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. Cells that were drawn are no longer
   drawn, and the row numbering changes to match the file.
1. **Can it be undone easily?** Yes. One commit drops the flag and the rows return.
2. **Can a machine prove it correct?** Yes. A test hides a row and a column and
   asserts the cells are gone, the next row keeps its number, and the neighbours
   move up and left.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Showing a hidden row on demand, and any interface for unhiding.
- Rows hidden by a filter rather than by the file, which are a different thing.
- Outline grouping and its collapse buttons.
- A merge whose first cell is hidden.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/hidden-rows/specs/workbook-viewing/spec.md sha256:7f66abe6d92a57f5c5df785aacf61c4316da554c886cd53b22b1459a83b4293e
- Artifact: openspec/changes/hidden-rows/proposal.md sha256:370a9bdf654438ca52fb4571a40be613f0b6a24a5a879fa8d711e91276984c41
- Words: "(none)"
# A merged range draws as one cell (L1)

## Why

A workbook merges across a heading row, a total, or a form field, and the reader
draws those as plain cells. The text lands in the first cell and the rest of the
range looks empty, so a heading is squeezed into one column and a label sits in
the wrong place. Two files in the corpus carry 17 and 61 merges; both look wrong
today.

## What Changes

- A merged range draws as one cell spanning its rows and columns, showing the
  value held by its first cell.
- The cells covered by a merge are not drawn separately.
- A merge keeps drawing while its first cell is scrolled out of view, so
  scrolling past a tall merge does not tear a hole in the sheet.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the cells it already shows now include merged ranges, drawn
  as the file describes them.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and its
  scenarios at archive.
- The model gains the merged ranges a sheet declares.
- The grid positions cells from the sizes the model resolved rather than from the
  virtualizer's own estimate, so a spanning element and a normal cell agree.
- `README.md` stops saying merged ranges are missing.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. A merged range draws as one cell
   where it used to draw as several. It extends `workbook-viewing`.
1. **Can it be undone easily?** Yes. One commit drops the merge layer and the
   cells appear again.
2. **Can a machine prove it correct?** Yes. A test with a hand-built workbook
   asserts one element spanning two columns and three rows, that the cells inside
   it are gone, and that a neighbour keeps its own position. A corpus test counts
   the merges in `a private modern workbook`.
3. **Does anything outside the change depend on it?** No. The merge shape is
   internal and lives in `design.md`.

## Out of scope

- Frozen rows and columns. The next change, and it needs its own layout: a frozen
  band cannot be pinned inside the same scrolling box.
- Hidden rows and columns, which need an index mapping the virtualizer does not
  have.
- A merge that a file declares with a range crossing another merge, which is not
  valid and which this change does not try to repair.
- Text overflow into an empty neighbour. A cell keeps its own box.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/merge-cells/specs/workbook-viewing/spec.md sha256:a410dd8c7dfae063119e7abe18796d02d34001dc10fb4f7d206e083fa3f79586
- Artifact: openspec/changes/merge-cells/proposal.md sha256:0e7b37e7c8c555252f1cc0231b42b17bae78b7a01b774a0dd2e5d5a46f55789b
- Words: "(none)"
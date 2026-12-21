# Long text runs over the empty cells beside it (L1)

## Why

A cover sheet, a report heading, a row label: the text is longer than its column and
the author left the cells beside it empty on purpose. Excel runs the text across
them. The reader cuts it at the cell edge, so a heading becomes
"Quarterly revenu" and the sheet looks broken.

## What Changes

- An unwrapped text cell draws its text across the empty cells to its right.
- It stops at the first cell that holds anything, and at the edge of the sheet.
- A number or an error stays in its own cell, which is what Excel does: a wide number
  does not spill, it shows hashes.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the text a cell draws may now extend past the cell, and the
  rule that cut it at the edge is replaced by a rule that cuts it at content.

## Impact

- `openspec/specs/workbook-viewing/spec.md`: one requirement added, and one scenario
  of the wrapping requirement replaced by the new rule at archive.
- The grid gains a decision per text cell and one layer of paint order.
- Nothing in the readers changes: this is the grid using what the model already has.
- `CHANGELOG.md` gains an entry.

## Routing

0. **Does observable behavior change?** Yes. Text draws outside its own cell.
1. **Can it be undone easily?** Yes. One commit takes the spill away.
2. **Can a machine prove it correct?** Yes. A cell whose right neighbour is empty
   draws with a visible overflow, and one whose neighbour holds a value does not.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Vertical spill, which Excel does not do.
- Text spilling from a merged range, which is already clipped to the range.
- Numbers that show hashes when too wide. A number keeps drawing at its own size and
  is clipped at the cell edge, which is a smaller wrong than hashes nobody can read.
- Wrapped cells, which grow their row instead.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/spill-text/specs/workbook-viewing/spec.md sha256:a904b88344a9578cf7a9c08edb100c1a72c24e3105a5a737dfa2e92c14b3f1fa
- Artifact: openspec/changes/spill-text/proposal.md sha256:bd67f5b2e7ee4b53957e78ea0038e21d66a59f2969afff1c4c6d5fbe5a83a19c
- Words: "(none)"
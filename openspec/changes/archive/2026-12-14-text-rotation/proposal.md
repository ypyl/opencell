# A cell whose text is turned draws it at that angle (L1)

## Why

A worksheet turns a label on its side when the column is too narrow for it, and a row of
such labels is how a table names its months or its categories. The file says so in one
attribute of the cell's alignment, and the product ignores it, so every turned label draws
flat and the table's header stops making sense.

A private workbook has one on a sheet and
carries `textRotation="45"`. In LibreOffice it runs diagonally up the sheet; here it runs
straight across and collides with its neighbours.

## What Changes

- A cell whose text is turned draws its text at that angle, and its fill and borders stay
  where they are.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the appearance requirement gains one scenario for a turned cell, and
  a new requirement says how the turn is drawn.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and two scenarios at
  archive.
- `src/model/style.ts` and `src/xlsx/styles.ts` carry the angle; `src/ui/Grid.tsx` turns the
  text, not the cell.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: a turned label draws turned.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a cell with a turn of 45 draws a span turned 45
   degrees the other way in CSS, and a cell with no turn draws no transform.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Vertical stacked text, where characters stand one above the other: the format can say
  that, and the file this change answers to does not.
- Turning a whole shape's text, which the shape layer already reads.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: openspec/changes/text-rotation/specs/workbook-viewing/spec.md sha256:7e647382e974c481676a06dd7accec1227a62fe32d4bb796c2370cb547229d78
- Artifact: openspec/changes/text-rotation/proposal.md sha256:e7ba3f334db119def610d6108cfb25a90c1e7b4449b8ca9c76805c157ad0bb7e
- Words: "(none)"

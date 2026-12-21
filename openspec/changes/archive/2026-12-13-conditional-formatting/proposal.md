# A rule styles the cells it matches (L1)

## Why

Conditional formatting is how a workbook says "make the negative numbers red" and
"shade this column from green to red". It is the difference between a sheet that reads
as data and one that reads as a report. The reader drops it, so every one of those
signals disappears and a finance sheet comes out flat.

## What Changes

- A rule that compares a value styles the cells in its range whose value satisfies the
  comparison, and leaves the rest alone.
- A rule that matches text styles the cells that contain, begin with or end with it.
- A colour scale shades each value between its ends.
- A rule the product does not understand changes nothing at all.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the appearance a cell keeps now includes what a conditional rule
  adds to it.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains four requirements and six scenarios
  at archive.
- The model gains the rules of a sheet, resolved to a test the grid can evaluate.
- The grid asks the rules about a cell as it draws it, so a rule over a hundred
  thousand rows costs nothing until a row is on screen.
- `CHANGELOG.md` gains an entry.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. Cells draw in colours and weights they
   did not have.
1. **Can it be undone easily?** Yes. One commit stops asking the rules.
2. **Can a machine prove it correct?** Yes. A hand-built workbook with one rule of
   each kind asserts the resulting fill and colour, and a rule the product cannot read
   asserts that nothing changed.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Data bars and icon sets, which draw a shape inside the cell rather than styling it.
- Rules driven by a formula (`expression`), which need a formula evaluator and are the
  reason formulas are still not calculated.
- The aggregate rules: top and bottom ten, above average, duplicates, unique.
- Rules that apply a number format or a border, which `dxf` allows and this change does
  not read.
- Overlapping rules obeying `stopIfTrue` and `priority` exactly. Every matching rule
  applies in the order the file lists them, and the last one wins per property.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/conditional-formatting/specs/workbook-viewing/spec.md sha256:69cad116b6c84ca56a4c1d0e41b8c2599c7849b01bb4f714cbe8ba43efe562b0
- Artifact: openspec/changes/conditional-formatting/proposal.md sha256:dfe6374a4c1db1b7584b35d022b356fc4561ad4880de614356c56820e7be0ffd
- Words: "(none)"
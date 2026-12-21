# Fix clipped turned cell text and shape text ink (L0)

## Why

Two text paths lose ink the file asks for:

- On `test_excel.xlsx` `Text`, cell `B4` is turned 45 degrees and holds
  `change orientation`; the grid clips the turned span at the cell edge and
  draws only `orientation`. The `workbook-viewing` requirement **A cell whose
  text is turned draws it at that angle** promises the full turned label.
- On the same sheet, shape `JiveSBS` has a purple theme text colour, but the
  shape renderer puts the colour in CSS `color` on an SVG `<text>` element,
  whose glyphs use SVG `fill`, so the title draws black. The `workbook-viewing`
  requirement **A shape the workbook draws is drawn where the file puts it**
  promises the text the file sets.

Callout shape geometry stays as ADR 0004 defines it; the remaining differences
in LibreOffice's capture are font-metric and scaling effects.

## What Changes

- Let a non-wrapping turned cell paint its turned text outside the cell box
  instead of clipping it at the edge.
- Give SVG shape text its file colour through `fill`, while keeping wrapped
  shape text's HTML colour.
- Add component tests for both behaviours.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Both behaviours restore existing `workbook-viewing` requirements.

## Impact

- `src/ui/Grid.tsx`, `src/ui/Rotation.test.tsx`, `src/ui/Shape.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: turned cell labels
   and shape text colours are already required and were being clipped or dropped.
1. **Can it be undone easily?** Yes, one code commit with no data or contract
   change.
2. **Can a machine prove it correct?** Yes: tests assert the turned cell allows
   overflow past its box and an SVG shape text element carries the file colour.
3. **Does anything outside the change depend on it?** No public API or external
   system.

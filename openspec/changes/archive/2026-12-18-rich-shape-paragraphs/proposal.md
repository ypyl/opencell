# Keep each shape paragraph's alignment and run style (L1)

## Why

`WithTextBox.xlsx` holds a text box with three paragraphs: `Line 1` left-aligned
in red, `Line 2` centred in green and `Line 3` right-aligned in blue. LibreOffice
draws each line with its own horizontal position and colour; OpenCell joins the
paragraphs into one text block with one style, so all three lines share the first
paragraph's alignment and colour.

## What Changes

- Read a shape's text as paragraphs with their own alignment and runs, keeping each
  run's size, weight, slant and colour.
- Draw a multi-paragraph shape one paragraph per line inside the shape, respecting
  each paragraph's alignment and each run's colour/style.
- Keep the existing single-paragraph shape text path unchanged.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a shape's text now keeps per-paragraph alignment and run
  styling.

## Impact

- `src/model/types.ts`, `src/xlsx/shapes.ts`, `src/ui/Grid.tsx`, and their tests.
- `CHANGELOG.md` gains an entry. No dependency and no package API changes.

## Routing

0. **Does observable behavior change?** Yes. A multi-paragraph shape now draws
   paragraphs with their own alignments and run colours instead of one flattened
   block.
1. **Can it be undone easily?** Yes. One commit removes the paragraph model and
   renderer branch.
2. **Can a machine prove it correct?** Yes. A reader test asserts paragraph runs
   and colours are read, and a Grid test asserts per-paragraph alignment and colour
   are rendered.
3. **Does anything outside the change depend on it?** No public package API or
   external system; the durable contract is the `workbook-viewing` spec.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/rich-shape-paragraphs/specs/workbook-viewing/spec.md sha256:a1e70080af4535cabdd87975051fd8d771f4e1edec49c8504a33b2a9065c7720
- Artifact: openspec/changes/rich-shape-paragraphs/proposal.md sha256:cd95a7f7b3d284f71a8bcc02e1ab66ca07c77cb0a3b93db29645de264c1169f9
- Words: "(none)"

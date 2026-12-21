# Draw built-in table styles from the theme (L2)

ADR: [0007. Draw built-in table styles from the theme](../../../adr/0007-draw-built-in-table-styles-from-the-theme.md)

## Why

`a private workbook` renders its tables in
LibreOffice with an orange header and peach alternating rows, or a blue header
with one or two lighter blue row tones. In this product the tables are white
grids. The `one table` table names the built-in style
`TableStyleMedium3` and carries no header `dxf`, so ADR 0005's rule has no
colour to derive from; the other tables in the workbook use Medium 2, Medium 9,
Medium 10 and Light 9, several also without a header `dxf`.

The built-in style colours are systematic: each family selects a theme accent
and a header/band pattern. Reading the style name against the theme colours
fixes the workbook and every other workbook using the built-in Light, Medium or
Dark styles.

## What Changes

- A table that names a built-in table style draws its header fill, header text
  colour, header weight and row bands from the workbook's theme accents and
  their lighter or darker tints.
- A two-tone style draws both band colours on alternating rows.
- A header `dxf` the table carries still wins for the header; an unknown style
  name keeps the old dxf fallback.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement covers drawing the colours a built-in
  table style names from the workbook theme, including two-tone bands and a
  header override.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and four
  scenarios.
- `src/xlsx/tables.ts` resolves built-in style names against the theme;
  `src/model/types.ts`, `src/xlsx/read.ts` and `src/ui/Grid.tsx` carry and draw
  the second band colour.
- `CHANGELOG.md` gains a line. No new dependency.

## Routing

0. **Does observable behavior change?** Yes: tables draw header and row fills
   and header text colour/weight they did not draw before.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: reader tests check the resolved
   fills, fonts and both bands, including a custom theme, and UI tests check the
   rendered cells.
3. **Does anything outside the change depend on it?** ADR 0005 decided the
   built-in palettes were out of scope; this change supersedes that decision
   with ADR 0007, so it is L2.

## Out of scope

- Column stripes, first/last column emphasis, total rows and filter buttons.
- Custom table styles stored in the workbook's `tableStyles` block.
- Table borders.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: adr/0007-draw-built-in-table-styles-from-the-theme.md sha256:75ce20c42934e5c82554551435d33ee7ca8170e1ed7036e5d5b92e3fd5980be8
- Artifact: openspec/changes/table-style-palettes/proposal.md sha256:0d61574ffaeddc18c1c886ee9084a8df7c5d5e91e304afe73269a80da2ba217e
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/table-style-palettes/specs/workbook-viewing/spec.md sha256:2164cd8a2a03fb7e23dddf359bae51f5b07eadd57245c60a517da9b3becbcacd
- Artifact: openspec/changes/table-style-palettes/proposal.md sha256:0d61574ffaeddc18c1c886ee9084a8df7c5d5e91e304afe73269a80da2ba217e
- Words: "(none)"

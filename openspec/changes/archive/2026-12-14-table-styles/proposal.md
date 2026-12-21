# Draw a table's header and bands (L2)

ADR: [0005. Draw a table's header and bands, and not its whole style](../../../adr/0005-draw-a-tables-header-and-bands.md)

## Why

An Excel table names a style instead of painting its cells. `a private workbook
Attributes (Yauhen Pyl).xlsx` has thirteen of them and its first sheet renders as a white
block here, where LibreOffice shows an orange header and alternating peach rows. The table's
own dxf records carry the header's colour and rule; the band is derived from that colour.

## What Changes

- A sheet draws a table's header row with the fill, weight, colour and rule the file names.
- A table that asks for row stripes draws its bands, alternating with the sheet's own paper.
- A cell's own fill still wins.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the appearance requirement gains a clause for a table's own
  formatting, and a new requirement says what a table draws.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and two scenarios at
  archive.
- `src/model/types.ts` gains the table list on a sheet.
- `src/xlsx/tables.ts` is new and reads the table parts.
- `src/ui/Grid.tsx` paints a band under the cells that carry none.
- `CHANGELOG.md` gains an entry. No dependency.

## Routing

0. **Does observable behavior change?** Yes: thirteen tables draw where nothing drew.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook with a table whose header dxf is a
   red fill draws a red header and a tinted first data row.
3. **Does anything outside the change depend on it?** Yes, and that is the level: the
   product now claims a class of formatting it did not claim before, and the ceiling of that
   claim is a decision. ADR 0005 holds it.

## Out of scope

- Excel's sixty built-in style palettes, column stripes, first and last column emphasis,
  total rows, and the filter buttons.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: adr/0005-draw-a-tables-header-and-bands.md sha256:d404930dd33cfc365202de5b18d7ddd68a41e667ab3b799c0a54fea3e03d7d3d
- Artifact: openspec/changes/table-styles/proposal.md sha256:6c423927dd3cfadd3ff3273ebcabff745fe6852d00601ce84b950b90878b53a4
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: openspec/changes/table-styles/specs/workbook-viewing/spec.md sha256:fd1e5725e1ba2047f15bf191306e199244c63deef5f34f4f3f4cd2098c0808b4
- Artifact: openspec/changes/table-styles/proposal.md sha256:6c423927dd3cfadd3ff3273ebcabff745fe6852d00601ce84b950b90878b53a4
- Words: "(none)"

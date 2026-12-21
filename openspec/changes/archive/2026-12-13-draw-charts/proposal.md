# A bar or pie chart is drawn from the values the file caches (L1)

## Why

A workbook with a chart shows an empty frame today. Charts are the last of the big
viewer capabilities, and the values are already in the file: Excel caches each series'
numbers and categories beside the chart, so drawing one needs no recalculation and no
reference to the cells.

## What Changes

- A bar chart draws one bar per cached value, scaled to the largest.
- A pie chart draws one slice per cached value, sized by its share.
- The chart sits where the file anchors it, at the size the file gives it.
- A chart of a kind this product does not draw leaves its space empty, and the sheet
  opens as it would without it.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the sheet it draws may now contain a chart.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains three requirements and three
  scenarios at archive.
- A reader for the chart parts, and the drawing reader gains a second kind of object
  beside pictures.
- The grid renders an SVG per chart, in the pane its anchor falls in, with the same
  position arithmetic as a picture.
- `CHANGELOG.md` gains an entry.
- No dependency is added; the drawing is plain SVG.

## Routing

0. **Does observable behavior change?** Yes. An area that was empty draws bars or
   slices.
1. **Can it be undone easily?** Yes. One commit stops drawing them.
2. **Can a machine prove it correct?** Yes. A hand-built chart with three cached
   values asserts three bars and three slices, with their heights checked against the
   largest value.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Line, area, scatter, radar, stock, bubble and 3D charts. Their space stays empty.
- Axis labels, legends, titles and gridlines. The bars and slices are the claim; the
  furniture is a second change.
- Series that carry no cached values, which would need references resolved against the
  sheet.
- Charts in the legacy `.xls` format.
- Charts whose anchor is a one-cell anchor with no explicit extent.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/draw-charts/specs/workbook-viewing/spec.md sha256:9c00302783ea2e9f03e51fccd311e74286032b93206976f9abdc10cdac3254ea
- Artifact: openspec/changes/draw-charts/proposal.md sha256:b9ae5eaa0da9513ef5b644e5b5050469093c8c231f975c056c20383280eab336
- Words: "(none)"
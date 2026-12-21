# Chart titles draw the text the file stores (L1)

## Why

`chart_hyperlink.xlsx` carries three bar charts whose title elements are present but
empty; LibreOffice draws the placeholder `Chart Title` above each plot, while
OpenCell draws no title at all. Charts with real stored titles would lose those too,
because the chart reader does not read title text and the chart model has no title
field.

## What Changes

- Read a chart's title text from its title text, rich text or cached title reference.
- When the chart declares a title element with no title text, draw the fallback
  `Chart Title`.
- When the chart deletes its title or carries no title element, draw no title.
- Draw the title above the chart's plotted data inside its panel.
- Add a changelog entry.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a chart now draws the title the file stores, a fallback title
  for an empty title element, or no title when none is declared.

## Impact

- `src/xlsx/charts.ts`, `src/model/types.ts`, `src/xlsx/read.ts`, `src/ui/Grid.tsx`,
  and their tests.
- `CHANGELOG.md` gains an entry. No dependency is added and no package API changes.

## Routing

0. **Does observable behavior change?** Yes. Charts gain title text, including the
   fallback title for an empty title element.
1. **Can it be undone easily?** Yes. One commit stops reading and drawing the title
   field.
2. **Can a machine prove it correct?** Yes. Reader tests cover stored text, empty
   fallback and deleted/absent title; a Grid test asserts the title appears above the
   plot.
3. **Does anything outside the change depend on it?** No. The chart title is internal
   to the viewer and its durable contract is the `workbook-viewing` spec.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/chart-titles/specs/workbook-viewing/spec.md sha256:1975fc44acbe9671807e02c992b4a176a1b49aa11f99be0d479abe8375205236
- Artifact: openspec/changes/chart-titles/proposal.md sha256:a4893c32b649c2024cd64400a7fc474abee5b051645495c1c88cde48674756bf
- Words: "(none)"

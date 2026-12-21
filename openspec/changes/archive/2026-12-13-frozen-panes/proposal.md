# Frozen rows and columns stay in view (L1)

## Why

Most workbooks freeze their header row, and many freeze a label column. The reader
scrolls them away with everything else, so by row 40 the column a number belongs to
is off screen and the sheet stops being readable. `a private workbook` and
`a private legacy workbook` in the corpus both do it.

## What Changes

- The rows and columns a file freezes stay in view while the rest of the sheet
  scrolls.
- The corner where a frozen row meets a frozen column stays fixed in both
  directions.
- The column letters and row numbers stay aligned with what they label, including
  across the frozen edges.
- A sheet that freezes nothing scrolls exactly as it does today.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the sheet its cells are drawn in now keeps the frozen rows
  and columns where the file put them.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and its
  scenarios at archive.
- The model gains the frozen counts a sheet declares.
- The grid gains a pane layout: one scrolling pane and three pinned ones, instead
  of a single scrolling box.
- `README.md` and `CHANGELOG.md` move frozen panes from "next" to done.
- No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. Scrolling a sheet that freezes a
   header leaves the header where it is. It extends `workbook-viewing`.
1. **Can it be undone easily?** Yes. One commit returns the grid to one pane.
2. **Can a machine prove it correct?** Yes, without layout: after scrolling deep
   into a frozen sheet the first row is still in the page, and on a sheet that
   freezes nothing it is not. A rendering test can tell those two apart.
3. **Does anything outside the change depend on it?** No. The frozen counts are
   internal and live in `design.md`.

## Out of scope

- Split panes, where the file shows a non-frozen split. Only `frozen` and
  `frozenSplit` are honoured; a split view scrolls as one.
- Hidden rows and columns.
- A merged range that crosses a frozen edge. Excel's own interface refuses to
  create one, and if a file carries one it is drawn in the pane that holds its
  first cell and clipped at the edge.
- Freezing on a sheet bigger than the limits, which is already refused.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/frozen-panes/specs/workbook-viewing/spec.md sha256:6f34e7bba138ecd9e46239aa527949a450a93b68ea94840d45f55b3a2c0963e9
- Artifact: openspec/changes/frozen-panes/proposal.md sha256:223b323d048051d165fc10b5d1abb61a31a91ef0f7f7d4fe6a03336f01fdc843
- Words: "(none)"
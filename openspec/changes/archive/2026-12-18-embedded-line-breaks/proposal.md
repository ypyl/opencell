# Keep stored line breaks in cell text (L1)

## Why

Workbooks such as `1k.xlsx` store multiline address values with line breaks in
the cell text but without the wrapping flag. The viewer treats those cells as
unwrapped, collapses the value to one clipped line and leaves the row at its
normal height. Other spreadsheets such as LibreOffice draw the stored breaks as
multiple lines and grow the row.

## What Changes

- A cell whose text carries a stored line break is drawn as wrapping text, inside
  its column width, and its row grows to show all of the text, even when the
  file does not set the wrapping flag.
- A cell with wrapping off and no stored line break still stays on one line and
  is cut at the cell edge as before.
- The durable requirement for wrapped text moves to cover stored line breaks.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: wrapped text and line breaks. A stored line break now
  makes a cell wrap and grow its row regardless of the file's wrapping flag.

## Impact

- `openspec/specs/workbook-viewing/spec.md` through the delta spec.
- `src/xlsx/read.ts`, `src/ui/Grid.tsx`, `src/ui/LineBreak.test.tsx`.
- `CHANGELOG.md` gains an Unreleased entry. No public package API change.

## Routing

0. **Does observable behavior change?** Yes: a cell with a stored line break and
   wrapping off now draws multiple lines and grows its row instead of staying on
   one clipped line. The durable `workbook-viewing` requirement moves with it.
1. **Can it be undone easily?** Yes, one commit with no data or contract change
   beyond the spec update.
2. **Can a machine prove it correct?** Yes: component and reader tests check that
   an unwrapped multiline cell wraps at the stored break and grows its row, while
   an unwrapped single-line cell still clips at the edge.
3. **Does anything outside the change depend on it?** The durable
   `workbook-viewing` spec is the contract and is updated by this change. No
   public package API or external system depends on it.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/embedded-line-breaks/specs/workbook-viewing/spec.md sha256:6870ebaa8c269407ece0bf794f680140cdd28c75e22f2e9b131ff06d47eea23d
- Artifact: openspec/changes/embedded-line-breaks/proposal.md sha256:63e6194c01aebe94d3153e40ca99c210ab6011fb8bc99b6d37045bb0f9b6d1d7
- Words: "(none)"

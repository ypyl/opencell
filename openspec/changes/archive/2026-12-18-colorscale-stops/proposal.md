# Complete colour-scale stop kinds (L0)

## Why

`colorscale.xlsx` uses colour-scale stops with `percent` and `formula` values
besides the supported `min`, `max`, `percentile` and `num`. OpenCell ignores
those stops when reading, which drops two of three scales on Sheet1 and leaves
truncated gradients on Sheet2, while LibreOffice draws all of them.

This restores the `workbook-viewing` requirement **A colour scale shades a value
between its ends**: every stop the file states must contribute to the scale.

## What Changes

- Read `percent` stops as a fraction of the min-to-max range and `formula` stops
  from a small safe arithmetic/cell-reference evaluator for simple formulas.
- Resolve `percentile` stops with the spreadsheet percentile-rank calculation
  rather than a plain linear interpolation between min and max.
- Drop a scale rule only when fewer than two stops can be resolved.
- Add conditional reader tests for percent, formula and percentile stops.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Colour scales now use all their stated stops and the same described
shading for percentiles and formula thresholds.

## Impact

- `src/xlsx/conditional.ts` and `src/xlsx/conditional.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a colour scale
   must shade values between the stops the file gives it.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: colour-scale reader tests cover
   percent, formula and non-uniform percentile stops.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xlsx conditional reader changes.

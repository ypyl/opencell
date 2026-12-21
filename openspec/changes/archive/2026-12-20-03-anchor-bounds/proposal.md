# Bound drawing and chart anchor coordinates (L0)

## Why

Drawing and chart anchors take their row and column from XML and pass them to
positioning loops without checking bounds. An anchor column such as
`1000000000` makes the image, chart and shape placement loops walk a billion
steps. This is the third child of the `security-limits` goal.

## What Changes

- Validate anchor rows, columns and offsets in the shared drawing helper and
  the chart reader: coordinates must be non-negative integers within the sheet
  limits, and offsets must be finite.
- Skip an image, chart or shape whose anchor is invalid instead of placing it.
- Add regression tests for oversized picture and chart anchors.

## Routing

0. **Does observable behavior change?** No requirement moves. Valid anchors
   keep their positions; invalid coordinates above the documented sheet limits
   are skipped instead of hanging the reader.
1. **Can it be undone easily?** Yes, one commit restores the prior parsing.
2. **Can a machine prove it correct?** Yes, image and chart tests with
   `1000000000` coordinates assert the item is skipped and the sheet opens;
   `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

# Stop legacy chart range collection at the point limit (L0)

## Why

The legacy chart range helper collects every populated cell in a range and
sorts them before the per-series point check runs. A dense sheet with a large
chart range can therefore sort many thousands of cells just to refuse the
chart. This is a follow-up child of the `security-limits` goal.

## What Changes

- Stop collecting in `rangeCells` as soon as more than `LIMITS.chartPoints`
  populated cells fall inside the range, raising the existing chart point
  limit error before any sort or value extraction.
- The existing dense-range chart test now exercises the early refusal path.

## Routing

0. **Does observable behavior change?** No requirement moves. A chart with
   more than 10,000 points was already refused; the refusal now happens before
   sorting the range instead of after building it.
1. **Can it be undone easily?** Yes, one commit restores the post-sort check.
2. **Can a machine prove it correct?** Yes, the existing 10,001-cell chart
   test in `src/xls/read.test.ts` asserts the chart point limit refusal, and
   `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

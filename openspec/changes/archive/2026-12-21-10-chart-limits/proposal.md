# Limit chart series and points and stop spreading series arrays (L0)

## Why

A chart part can declare thousands of series or data points, and the grid
computes the maximum series length by spreading every series as function
arguments. Enough series make rendering throw a stack-size error; enough
points make the chart renderer hang. This is the tenth child of the
`security-limits` goal.

## What Changes

- Add `chartSeries` and `chartPoints` to the workbook limits and refuse chart
  data above them in the XLSX and XLS chart readers while naming the limit.
- Replace the grid's spread-based maximum with a loop.
- Add regression tests for excessive chart series in both formats and for the
  limit message.

## Routing

0. **Does observable behavior change?** No requirement moves beyond applying
   the existing limits principle to charts: ordinary charts with up to 100
   series and 10,000 points per series draw as before; hostile oversized chart
   data is refused with the named limit instead of crashing or hanging.
1. **Can it be undone easily?** Yes, one commit restores the previous bounds.
2. **Can a machine prove it correct?** Yes, chart tests assert the series and
   point refusals, and `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API changes;
   the documented limits grow by two named entries.

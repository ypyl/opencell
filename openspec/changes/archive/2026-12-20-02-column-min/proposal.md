# Clamp column ranges in the XLSX reader (L0)

## Why

A sheet's `<col min="...">` range is trusted after only a finite-number check.
A negative `min` such as `-1000000000` makes the width loop run a billion times
and grow `hiddenColumns` or the width map until the page stalls or runs out of
memory. This is the second child of the `security-limits` goal.

## What Changes

- Clamp each column range to whole columns between 1 and the column limit
  before looping, and skip ranges that fall entirely outside it.
- Add a regression test with a negative range and a hidden flag.

## Routing

0. **Does observable behavior change?** No requirement moves. The existing
   limits requirement says a file beyond the limits is refused or kept within
   them; a malformed coordinate must not hang the reader.
1. **Can it be undone easily?** Yes, one commit restores the prior loop.
2. **Can a machine prove it correct?** Yes, a test reads a workbook with
   `min="-1000000000"` and asserts the clamped columns, and
   `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No. Public API, formats,
   and limits are unchanged.

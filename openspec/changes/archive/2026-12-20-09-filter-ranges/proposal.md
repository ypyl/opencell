# Clamp auto-filter ranges to the sheet (L0)

## Why

Sheet, table, HTML-export and legacy auto-filter ranges are accepted without
clamping to the sheet's rows and columns. A filter such as `A1:A999999999`
makes opening or applying the filter walk a billion rows. This is the ninth
child of the `security-limits` goal.

## What Changes

- Add one `clampRange` helper and clamp every auto-filter range to the sheet's
  row and column bounds in the XLSX, XLS and HTML readers.
- Add regression tests for an out-of-bounds sheet filter, table filter and HTML
  filter.

## Routing

0. **Does observable behavior change?** No requirement moves. A filter range
   cannot refer to cells beyond the sheet; valid ranges keep their bounds and
   the existing filter behavior.
1. **Can it be undone easily?** Yes, one commit restores the unclamped ranges.
2. **Can a machine prove it correct?** Yes, reader tests assert clamped
   auto-filter ranges, and `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

# Refuse document types in every workbook XML part (L0)

## Why

The main workbook XML parser refuses a part that declares `<!DOCTYPE`, but the
drawing, chart, sheet-relationship and comment parsers call `DOMParser`
directly without that check. A crafted secondary part bypasses the refusal the
spec already promises. This is the eighth child of the `security-limits` goal.

## What Changes

- Add one shared XML part parser that refuses `<!DOCTYPE` with the existing
  external-entity message, and use it for workbook XML, drawings, charts,
  sheet links, comments and the sheet rewriter.
- Let the comments reader propagate that refusal instead of swallowing it as
  missing comment metadata.
- Add regression tests for a DOCTYPE in a drawing part and a comments part.

## Routing

0. **Does observable behavior change?** No requirement moves. The durable
   scenario "refuses a part that declares an external entity" already requires
   refusing the workbook; secondary parts now behave the same as the main
   workbook part.
1. **Can it be undone easily?** Yes, one commit restores the per-parser calls.
2. **Can a machine prove it correct?** Yes, image and comment tests assert the
   refusal, and `bash scripts/verify.sh` runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

# Track actual inflated bytes across a zip entry reads (L0)

## Why

The zip reader checks the declared sizes in the central directory against the
uncompressed-size limit, then lets each entry inflate up to the full limit on
its own. A workbook that declares zero sizes for many entries passes the
directory check and can still decompress each part up to the full limit. This
is the seventh child of the `security-limits` goal.

## What Changes

- Keep a running total of bytes actually returned by a zip entry read, pass the
  remaining budget to each read, and refuse when the total would exceed
  `LIMITS.uncompressedBytes` while naming the workbook limit.
- Add regression tests for two entries that individually fit but together pass
  the limit, and for an inflate call that reaches its remaining budget while
  naming the original limit.

## Routing

0. **Does observable behavior change?** No requirement moves. The durable
   requirement "A file beyond the limits is refused, never shown in part"
   already names the uncompressed-size limit; the check now follows actual
   output instead of untrusted declared sizes.
1. **Can it be undone easily?** Yes, one commit restores the per-entry check.
2. **Can a machine prove it correct?** Yes, zip tests assert the cumulative
   refusal and inflate test asserts the reported limit; `bash scripts/verify.sh`
   runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

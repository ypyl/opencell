# Check file size before reading its bytes (L0)

## Why

The viewer reads the entire chosen file into an `ArrayBuffer` before the
reader checks the 64 MB file-size limit. A multi-gigabyte local file is loaded
into memory first and only then refused. This is a follow-up child of the
`security-limits` goal.

## What Changes

- Check `file.size` against `LIMITS.fileBytes` before calling `file.arrayBuffer`
  and refuse with the existing file-size limit error.
- Add a regression test whose oversized file rejects without its `arrayBuffer`
  being called.

## Routing

0. **Does observable behavior change?** No requirement moves. The existing
   file-size limit still refuses the same files; the refusal now happens before
   reading the bytes instead of after.
1. **Can it be undone easily?** Yes, one commit restores the previous order.
2. **Can a machine prove it correct?** Yes, the viewer test asserts the limit
   message and that `arrayBuffer` is never called; `bash scripts/verify.sh`
   runs lint, build and tests.
3. **Does anything outside the change depend on it?** No public API or format
   contract changes.

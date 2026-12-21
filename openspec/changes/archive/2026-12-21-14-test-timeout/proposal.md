# Give UI tests a 15-second timeout (L0)

## Why

The full test suite creates 72 jsdom environments at once. Under local machine
load the heavier UI tests regularly finish just after Vitest's default
5-second timeout, turning `bash scripts/verify.sh` red on unrelated changes
even though the same tests pass alone. This is test harness reliability, not
product behavior.

## What Changes

- Set `testTimeout: 15000` in the Vitest configuration so the existing UI
  tests have enough headroom under parallel load.
- Run the full suite to confirm the timeout flake is gone.

## Routing

0. **Does observable behavior change?** No. The product code is unchanged;
   only the test runner timeout moves.
1. **Can it be undone easily?** Yes, one line in `vite.config.ts`.
2. **Can a machine prove it correct?** Yes, `bash scripts/verify.sh` runs the
   full suite and should now pass consistently under the same parallel load.
3. **Does anything outside the change depend on it?** No. No public API,
   format, or contract changes.

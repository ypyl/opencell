# Tasks

## 1. Scrub remaining labels

- [x] 1.1 Replace the remaining private cell labels, version headings and dates in tracked docs and tests with neutral values; verify a tracked-file grep finds none of them.
- [x] 1.2 Recompute affected archived approval hashes; verify every archived change passes `node scripts/gate.mjs <name> --verify`.

## 2. Integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

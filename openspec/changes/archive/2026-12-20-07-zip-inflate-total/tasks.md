# Tasks

## 1. Track cumulative zip output

- [x] 1.1 Add a running inflated-byte total to `readZip`, pass the remaining
  budget into entry reads, and report `LIMITS.uncompressedBytes` in the
  over-limit message.
  Verify: a second entry cannot exceed the remaining budget.
- [x] 1.2 Add tests in `src/zip/zip.test.ts` and `src/zip/inflate.test.ts` for
  cumulative stored entries and the inflate budget message.
  Verify: targeted tests pass and reject with `/uncompressed size limit/`.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.

# Tasks

## 1. Bound HTML export parsing

- [x] 1.1 Add `htmlFileBytes: 8 * 1024 * 1024` to `LIMITS` and refuse larger
  HTML exports in `src/html/read.ts` before decoding.
- [x] 1.2 Limit the format sniff to a prefix so it does not decode the whole
  file before the size refusal.
- [x] 1.3 Add a regression test in `src/html/read.test.ts` for an HTML export
  above the limit.
  Verify: targeted tests pass and reject with `/HTML file size limit/`.
- [x] 1.4 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.

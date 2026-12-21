# Tasks

## 1. Raise the test timeout

- [x] 1.1 Set `testTimeout: 15000` in `vite.config.ts`.
  Verify: the Vitest config still passes type checking and the build.
- [x] 1.2 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and the full test suite pass.

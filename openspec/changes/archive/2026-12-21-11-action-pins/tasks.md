# Tasks

## 1. Pin workflow actions

- [x] 1.1 Replace major-tag action references in `.github/workflows/publish.yml`
  and `.github/workflows/pages.yml` with their current full commit SHAs and a
  version comment.
- [x] 1.2 Add `scripts/action-pins.test.mjs` asserting every remote `uses:`
  reference is pinned to a 40-hex commit SHA.
  Verify: `node --test scripts/action-pins.test.mjs` passes.
- [x] 1.3 Run `bash scripts/verify.sh` and review the change.
  Verify: checks, lint, build and tests pass.

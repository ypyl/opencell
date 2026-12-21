# Tasks

## 1. Extend the registry wait

- [x] 1.1 Raise the smoke retry loop from 20 to 60 attempts in `.github/workflows/publish.yml`.
  Verify: `publish.yml` parses as YAML and still has no npm token reference.

## 2. Verification and integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm checks, lint, build and tests pass.
  Verify: exit 0 with 480 tests passed and 12 skipped.
- [x] 2.2 Run `review-change`, archive, merge and push `master`.
  Verify: `git status` clean and `master` pushed to `origin`.

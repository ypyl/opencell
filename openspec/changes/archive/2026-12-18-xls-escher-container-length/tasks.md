# Tasks

## 1. Tolerate overlong Escher container slices

- [x] 1.1 Clamp an overlong Escher container to the available slice, parse its children, and stop that container without weakening non-container records.

## 2. Verification and integration

- [x] 2.1 Add a legacy picture test with an overlong `DgContainer` and assert the anchored PNG is read.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

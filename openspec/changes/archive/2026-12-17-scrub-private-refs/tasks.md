# Tasks

## 1. Scrub the reintroduced references

- [x] 1.1 Replace the private workbook filename in `CHANGELOG.md` and the archived `reveal-match-frozen-pane` proposal and tasks with neutral descriptions; verify a tracked-file grep finds no reintroduced private filename.
- [x] 1.2 Verify `node scripts/gate.mjs reveal-match-frozen-pane --verify` and all archived change hashes still pass.

## 2. Integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

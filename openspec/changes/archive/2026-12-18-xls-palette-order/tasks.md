# Tasks

## 1. Defer legacy colour resolution

- [x] 1.1 Store raw fill pattern, pattern colour and border fields on parsed legacy XFs instead of resolving them in the globals loop.
- [x] 1.2 Resolve fill and border colours from the finished palette when building workbook styles.

## 2. Verification and integration

- [x] 2.1 Add the legacy reader test with an `XF` before a custom `PALETTE` and prove fill and border colours match the palette.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

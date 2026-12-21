# Tasks

## 1. Tolerate loose VML markup

- [x] 1.1 Normalize HTML void tags and entities in a VML text box before XML parsing.
- [x] 1.2 Skip pictures and shapes from a VML drawing whose markup still cannot be parsed rather than failing the workbook.

## 2. Verification and integration

- [x] 2.1 Add a VML button test with a `<br>` caption.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

# Tasks

## 1. Read the legacy comment records

- [x] 1.1 Parse BIFF8 `OBJ` object ids, `TXO` text with its `CONTINUE` records, and `NOTE` records; verify with reader tests that the sheet gets each note's cell, text and author.
- [x] 1.2 Ignore a note with no text object or empty text; verify with the same reader tests.

## 2. Integration

- [x] 2.1 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.2 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

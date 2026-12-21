# Tasks

## 1. Read and draw chart titles

- [x] 1.1 Read stored title text from rich text, cached string reference or literal title, fall back to `Chart Title` for an empty title element, and report null for a deleted or absent title.
- [x] 1.2 Carry the title through placement into `SheetChart` and draw it above the chart's plotted data.

## 2. Verification and integration

- [x] 2.1 Add reader and Grid tests covering stored title text, empty-title fallback, deleted title and absent title.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

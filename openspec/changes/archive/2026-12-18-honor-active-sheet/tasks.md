# Tasks

## 1. Record the active sheet in the model

- [x] 1.1 Read `workbookView@activeTab` in the xlsx reader and `WINDOW1` current tab in the xls reader into an optional active sheet index; verify with reader tests for both formats and no active sheet.
- [x] 1.2 Start the viewer on that active sheet when visible, falling back to the first visible sheet when absent or hidden; verify with component tests for active, hidden fallback and no active sheet.

## 2. Integration

- [x] 2.1 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.2 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

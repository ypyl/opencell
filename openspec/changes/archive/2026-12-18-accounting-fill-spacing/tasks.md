# Tasks

## 1. Carry the accounting sides from the formatter to the cell

- [x] 1.1 Return the text before and after an accounting fill token from the number formatter while keeping `formatValue`'s display string unchanged; verify with a formatter test and the existing accounting padding test.
- [x] 1.2 Put the optional accounting sides on the cell model when a file uses a format with a fill token; verify with a reader test that an accounting-formatted cell carries both sides.

## 2. Draw accounting cells spread across the cell

- [x] 2.1 Draw the two accounting sides at opposite edges of the cell while edited cells keep their plain text; verify with a component test on the drawn cell.
- [x] 2.2 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.3 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

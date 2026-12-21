# Tasks

## 1. Keep wrapped text inside its box

- [x] 1.1 Cap a wrapped text block at the cell's content height so overflow clips at the bottom and the first line stays visible, keeping the cell's vertical alignment for text that fits; verify with a component test asserting the text block's `maxHeight` and the cell's bottom alignment.
- [x] 1.2 Add the Unreleased `CHANGELOG.md` entry.

## 2. Integration

- [x] 2.1 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

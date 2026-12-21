# Tasks

## 1. Honor stored line breaks in layout and drawing

- [x] 1.1 Grow a row for a cell whose text contains a line break, even when the file does not set wrapping; verify with a reader test that an unwrapped multiline cell gets the same tall row as a wrapped one.
- [x] 1.2 Wrap and draw an unwrapped cell whose text contains a line break instead of collapsing it or spilling it; verify with the `wraps text at a stored line break and grows the row` test.
- [x] 1.3 Keep an unwrapped single-line cell on one line and cut at the cell edge; verify with the existing `cuts text that does not wrap at the cell edge` test.

## 2. Record the change

- [x] 2.1 Add the Unreleased `CHANGELOG.md` entry.
- [x] 2.2 Run `bash scripts/verify.sh` and confirm lint, build and all tests pass.

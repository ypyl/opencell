# A merged cell draws its runs too (L0)

## Why

A merged cell is drawn by its own path: the plain box that spans the range, filling the
whole rectangle with a single span of text. That path predates rich-text runs and still
writes the cell's concatenated text, so the run list read from the file is dropped there.

`a private modern workbook`, a summary sheet, merges the header row `I2:O2` and `B2:G2`. Its text is two
runs, the second bold and red:

```
Version B (a date )   +   a private cell label   (run 2: bold, red, Arial 10)
```

LibreOffice draws the second run red; we draw the whole header black because the merge path
never looks at the runs.

This is a defect against the requirement that a cell of several runs draws each run.

## What Changes

- A merged cell draws its runs the way an unmerged cell does.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a merged cell holding a red run draws the run in
   its colour.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- One render path in `src/ui/Grid.tsx` and one test. `CHANGELOG.md` gains a clause.

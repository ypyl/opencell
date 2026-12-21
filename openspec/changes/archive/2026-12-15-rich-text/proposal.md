# A cell with mixed formatting draws each run (L1)

## Why

A cell's string can be split into runs, each with its own weight, slant, underline, strike,
size and colour. People use it for emphasis inside a sentence, for a heading half in bold,
and for a label where one word is red. We join the runs into one string and draw the whole
cell in the cell's base font, so the emphasis disappears.

The corpus has it in three workbooks: `a private modern workbook` 13 cells, `a private sample workbook` 5, and
`a private workbook` 2.

## What Changes

- A cell made of several runs draws each run with the weight, slant, underline, strike, size
  and colour the run states, on top of the cell's own style.
- A cell with one run, or none, draws as it does today.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a new requirement says a cell with several runs draws each as the file
  gives it.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and two scenarios.
- `src/model/types.ts` gains the run list on a cell, `src/xlsx/read.ts` reads it from the
  shared string table and inline strings, and `src/ui/Grid.tsx` draws the runs.
- The legacy reader is untouched: its rich-text runs live in a formatting record this reader
  does not walk, and no `.xls` file in the corpus needs it. Recorded in `REPO-FACTS.md`.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: emphasis inside a cell draws.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a string with a bold red run draws that run bold
   and red, and a plain string draws as before.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/rich-text/specs/workbook-viewing/spec.md sha256:208cf28117780447adf9dd5a893a1f39ac5eb49456d9da9ae0b2dcc853b29b39
- Artifact: openspec/changes/rich-text/proposal.md sha256:5f0ecf70313b53357ef69fb46f483e7eb47ec02ae7b4b146111b8f92b1d5f727
- Words: "(none)"

# A workbook with everything in it, rendered in CI (L0)

## Why

Every serious bug this project has had came from a real workbook: a row height read in
the wrong unit, a shared string cut across a record, an anchor's corners looked for on
the wrong element, a cell written into no namespace. None of those would have been
caught by CI, because the corpus lives outside the repository and the hosted run only
tests hand-built parts one at a time.

A workbook the tests generate themselves closes that gap without putting a customer file
in git: one fixture that carries every feature at once, rendered as a whole and compared
against a committed snapshot. A change that breaks a feature in combination with another
now fails in CI rather than in a screenshot.

## What Changes

- A fixture builder produces one workbook that carries styles, a font family, number
  formats, a merged range, a frozen row, a hidden row and column, a picture, a link, a
  conditional rule, a chart, a spilling label and a formula.
- A test renders it through the grid and compares the result against a committed
  snapshot of what each cell shows and how it is drawn.
- The snapshot is text, so a regression is a readable diff rather than an image nobody
  opens.

## Capabilities

None. This change adds a test and a fixture. No behavior moves, which is why it is L0
and carries `skip_specs`.

## Impact

- `src/test/kitchen-sink.ts`, the fixture.
- `src/ui/KitchenSink.test.tsx` and its snapshot.
- Nothing in `src/` outside the test folder changes.

## Routing

0. **Does observable behavior change?** No. It is a test.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** That is the whole point: the snapshot is the
   proof, and it fails when the rendering changes.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Real corpus files, which stay outside the repository.
- Pixel comparison, which would need a browser in CI and a pile of binary baselines.
- A snapshot of the legacy format, which the same fixture builder could produce later.

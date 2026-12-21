# The sheet is paper, the chrome stays dark (L1)

## Why

Every colour in a workbook was chosen against white paper. The grid paints the application's
dark surface underneath them instead, so a reader gets a file that fights its own viewer:

- black text draws black on near-black, and only the browser's automatic dark mode makes it
  legible. That mechanism does not reach vector text, so the labels of a Gantt stayed dark
  on dark until the shape layer learned to lift them, which is a lie about the file.
- a white panel behind a title arrives as a white rectangle on a dark page, which reads as a
  hole rather than a heading.
- a chart's series colours, chosen for a white slide, lose their contrast.

Two workarounds already exist for this, and both are the same workaround: lift a dark colour
because the surface it lands on was never the file's. The cause is the surface.

## What Changes

- The sheet draws on white paper, with the light grey gridlines and the light header band a
  spreadsheet has, and dark text in those headers.
- The cell editor opens white with dark text, so typing in a cell looks like typing in the
  file rather than in a form field.
- The application's chrome stays exactly as it is: the top bar, the name and value bar, the
  tab strip and the buttons keep their dark theme.
- The lift for a shape's text is deleted, because the thing it compensated for is gone.

No requirement moves: a cell still draws the fill, the border and the colour the file gives
it. What changes is the surface they land on, which no requirement named, and which only a
person looking at the screen can judge.

## Routing

0. **Does observable behavior change?** A restyle, and this file's own rule says a restyle
   that leaves every requirement as it was is not a behaviour change.
1. **Can it be undone easily?** Yes, one commit: a handful of colours.
2. **Can a machine prove it correct?** No. A test can prove the surface is white, but
   whether the result looks like a spreadsheet is a judgement.
3. **Does anything outside the change depend on it?** No.

The second answer is the one that lifts this above L0, so it is L1 with `skip_specs`: the
proposal is the whole change and the gate is the whole review.

## Out of scope

- A light and dark switch. This decides one look, not two.
- Any change to the chrome.
- Printing, and the page setup a real spreadsheet would use.

## Approval

- Gate: L1 whole change
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: openspec/changes/paper-sheet/proposal.md sha256:78a3906fb0ae6791f35fdff5195ae668252304579d42023836bbe51e988e296f
- Words: "(none)"

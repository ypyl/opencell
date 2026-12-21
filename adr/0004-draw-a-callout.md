# 0004. Draw a callout, and nothing else new

- Status: Accepted
- Date: 2026-12-14

## Context

ADR 0003 drew the shapes a sheet carries and put every preset geometry other than `rect`,
`roundRect`, `ellipse`, `line`, `straightConnector1` and `bentConnector3` outside the
ceiling, because a star drawn as a rectangle is a lie.

The corpus then showed what that leaves out. a sheet of a private sample workbook carries six
`callout2` shapes: a white box with `a sample label` or `another sample label` in it, and a pointer that
runs out of the box to the date on the timeline it names. Drawn as nothing, those labels
are missing from the diagram and the sheet says six shapes were skipped; the count is
honest, but the fix is cheap.

A callout is the one preset where the alternative to drawing it is not "a shape is
missing" but "a label that explains the diagram is missing".

## Decision

A callout is drawn: its box, its text, and its pointer.

The pointer is the wedge the file describes. Its geometry is four numbers the shape already
carries: two points on the box edge and the tip, each a fraction of the box's width and
height. The wedge is drawn first and the box over it, so the pointer comes out of the box
the way it does in Excel without a general path engine.

Everything else stays out of the ceiling. A star, an arrow, a chevron or the several
hundred other presets is still skipped and counted, and this decision is not a step toward
a general DrawingML renderer; it is one preset that carries a label.

## Consequences

- The two Gantt sheets draw their labels, and the skipped count on those sheets falls from
  six to zero.
- The model gains one field on a shape, the pointer, resolved to pixels so the renderer
  needs no adjustments.
- Six adjustment values land in the reader and only four are used. The other two shape the
  curve of the wedge in Excel, and a `shortcut:` marker names the ceiling.
- ADR 0003's ceiling is amended, not replaced: the sentence that lists what is drawn gains
  a callout. Its status changes to `Amended by 0004` and its text is left alone.

## Alternatives

- **Keep skipping them.** The diagram loses the labels that explain it, and every such
  sheet carries a warning about shapes a reader cannot see the reason for.
- **Draw the box and drop the pointer.** The label would then float with no indication of
  what it points at, which is worse than the count it replaces.
- **A general geometry engine**, which is the complete renderer ADR 0003 rejected.

# Draw the shapes a sheet carries (L2)

ADR: [0003. Draw the shapes a sheet carries, up to a stated ceiling](../../../adr/0003-draw-the-shapes-up-to-a-ceiling.md)

## Why

Two of the five visible sheets of `a private sample workbook` are almost entirely shapes. The Gantt
on the shapes sheets is bars, arrows, a month frame and text boxes; the grey panel
behind the title of Graphic is a rectangle. The product drops all of it, so those sheets
draw as loose labels on an empty grid and a reader cannot tell a deliberate limit from a
broken viewer. Two reports have already been filed on that confusion.

## What Changes

- A sheet draws the shapes its file anchors to cells: their fill, their line, their
  arrowheads, their text and their rotation.
- A shape moves and stretches with the rows and columns it is anchored to.
- A shape that the product cannot draw is skipped, and the sheet says how many it skipped.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: two requirements are added, one for drawing a shape where the file
  puts it and one for a shape the product cannot draw.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains two requirements and eight scenarios at
  archive.
- `src/model/types.ts` gains a resolved shape type, filled by the modern reader.
- `src/ui/Grid.tsx` gains one layer above the pictures.
- `src/xlsx/read.ts` and a new reader for the drawing part's shapes.
- `REPO-FACTS.md` gains the corpus sheets this is proved against, and the ceiling.
- `CHANGELOG.md` gains an entry. No dependency is added.

## Routing

0. **Does observable behavior change?** Yes. Sheets that draw as loose labels now draw as
   diagrams, and the product promises to draw them.
1. **Can it be undone easily?** Yes for a commit: the layer can be removed and the reader
   left in place. It is not a data operation, touches nothing a user owns, and publishes
   no contract.
2. **Can a machine prove it correct?** Yes. A workbook that anchors a filled rectangle to
   a cell range is drawn at that range, with that fill, above the cells; a shape whose
   preset the product does not know is skipped and counted. Both are tests.
3. **Does anything outside the change depend on it?** Yes, and that is why it is L2: the
   product's drawing boundary moves. What a sheet renders used to be cells, merges,
   pictures and two chart kinds. It becomes cells, merges, pictures, charts and a
   drawing layer with a stated ceiling, which the durable spec has to say and every later
   change has to respect. The ADR is the record of where the ceiling sits.

## Out of scope

- 3D, shadows, glows, soft edges, patterns, WordArt and text effects.
- Preset geometries other than rectangles, rounded rectangles, ellipses and connectors.
- Grouped transforms.
- Shapes in `.xls`, which needs a second renderer for Escher records.
- Editing, selecting or moving a shape. The layer draws.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: adr/0003-draw-the-shapes-up-to-a-ceiling.md sha256:037beb540899a9a91c6e0eacd03b8810465f36a5fa01c3d687dfd4d639dd57ba
- Artifact: openspec/changes/draw-shapes/proposal.md sha256:90aaeed87bb0c5bffa9233d14a1acc1d0481c52e4a819230f1961ba98e50fa5f
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: openspec/changes/draw-shapes/specs/workbook-viewing/spec.md sha256:1cd91a84ea49f3c2c3e75c3c91bdbefd0815fc315e270ba7d4c6873926d2cdf5
- Artifact: openspec/changes/draw-shapes/proposal.md sha256:90aaeed87bb0c5bffa9233d14a1acc1d0481c52e4a819230f1961ba98e50fa5f
- Words: "(none)"

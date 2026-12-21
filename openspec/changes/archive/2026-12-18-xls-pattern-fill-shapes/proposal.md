# Draw legacy patterned shape fills as translucent fills (L0)

## Why

`cell-anchored-group.xls` gives several grouped rectangles pattern/hatch fills.
Those shapes store `fillType=1`, a black foreground colour and a pattern texture
index. OpenCell reads only the foreground colour as a solid fill, so the patterned
panel and bars become solid black and cover the grouped geometry and labels that
LibreOffice shows through its grey hatch.

This restores the `workbook-viewing` requirement **A shape the workbook draws is
drawn where the file puts it** for shapes with legacy patterned fills.

## What Changes

- Recognise a legacy OfficeArt patterned fill and draw it as a translucent version
  of its foreground colour instead of an opaque solid fill, using the pattern texture
  index as a density hint.
- Add a legacy shape test for a patterned fill.
- Record the approximation as a `shortcut:` marker until the shape model supports
  true SVG patterns.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Patterned legacy shapes keep their outline and geometry visible instead of
turning into a solid black block.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a patterned shape
   must draw its fill as the file asks rather than becoming an opaque black block.
1. **Can it be undone easily?** Yes, one commit in the xls fill resolver.
2. **Can a machine prove it correct?** Yes: a patterned-fill shape test fails before
   the fix with an opaque `rgb(0, 0, 0)` fill and passes with a translucent fill.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xls shape reader changes.

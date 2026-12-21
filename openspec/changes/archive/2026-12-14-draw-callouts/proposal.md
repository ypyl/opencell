# Draw a callout (L2)

ADR: [0004. Draw a callout, and nothing else new](../../../adr/0004-draw-a-callout.md)

## Why

a sheet of a private sample workbook carries six `callout2` shapes: a white box reading
"a sample label", "another sample label" or "a third sample label", and a pointer that runs to the date on the
timeline it explains. ADR 0003 put that preset outside its ceiling, so the labels are
missing from the diagram and the sheet says six shapes were skipped. The count is honest,
and the fix is one preset.

## What Changes

- A callout draws its box, its text, and the wedge that points at what it names.
- The ceiling stays where ADR 0003 put it: this is the one preset added, and a star or a
  chevron is still skipped and counted.

## Capabilities

None. The requirements in `workbook-viewing` already say that the shape a sheet anchors is
drawn with its fill, line and text; the ceiling is an implementation limit recorded in the
ADR, not a promise in the spec. The change carries `skip_specs`, so it has one gate.

## Impact

- `src/model/types.ts` gains the pointer on a shape, resolved to pixels.
- `src/xlsx/shapes.ts` reads the four adjustments that place it.
- `src/ui/Grid.tsx` draws the wedge under the box.
- ADR 0003's status becomes `Amended by 0004`. Its text and its approval stay as they were.
- `REPO-FACTS.md` records that the two Gantt sheets now skip nothing. `CHANGELOG.md` gains
  a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: six labels appear per Gantt sheet.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook carrying a callout draws a wedge
   from its box to the point the adjustments name, and a star is still counted.
3. **Does anything outside the change depend on it?** Yes, and that is the level: the
   ceiling of the drawing layer moves, and the ceiling is a decision an ADR holds. It is
   L2 for the same reason ADR 0003 was.

## Out of scope

- Any other preset geometry.
- The curved edges Excel gives the wedge: two of the six adjustment values are read and
  ignored, with a `shortcut:` marker naming the upgrade.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-14
- Artifact: adr/0004-draw-a-callout.md sha256:9935c37db0a6bf3aa192b1b3e8447377ce7136ff456501a330b98f4e6eac6a16
- Artifact: openspec/changes/draw-callouts/proposal.md sha256:f7332daf1bc96453a2d571c06505981905e069063d1a396116a531e916539e53
- Words: "(none)"

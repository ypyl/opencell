# Draw VML form-control shapes in xlsx sheets (L0)

## Why

`button-form-control.xlsx` stores the button face as a legacy VML shape in
`vmlDrawing1.vml` and also carries a hidden DrawingML fallback shape with the
caption. OpenCell reads the DrawingML shape and shows only the caption text; it
ignores the VML shape so the button fill, border, size and centred label are
missing. LibreOffice draws the grey button with the same caption.

More generally, xlsx form controls (button, checkbox, radio, group box,
dropdown, list and text) are VML shapes anchored to cells, and some sheets also
have hidden DrawingML fallback shapes. This restores the `workbook-viewing`
requirement **A shape the workbook draws is drawn where the file puts it** for
legacy VML controls and stops hidden fallback shapes from drawing.

## What Changes

- Read legacy VML drawing parts from a sheet's relationships and turn visible
  form-control shapes into `SheetShape` entries at their cell anchor, with the
  fill, line, text alignment, font size and colour the VML sets.
- Skip a DrawingML shape marked `hidden` without counting it as skipped.
- Map VML system colours such as `buttonFace` and `windowText` to CSS colours.
- Add tests for a VML button shape and a hidden DrawingML shape.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. VML form controls now draw at their anchors and hidden fallback shapes do
not draw.

## Impact

- `src/xlsx/shapes.ts` and `src/xlsx/vml.test.ts` / `src/xlsx/shapes.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a form-control
   shape the file anchors must draw where the file puts it, and a hidden shape
   must not draw.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: VML button-shape fields and hidden
   shape omission tests fail before the change and pass after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xlsx shape reader changes.

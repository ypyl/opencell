# Tolerate loose HTML in legacy VML form-control drawings (L0)

## Why

`BrNotClosed.xlsx` stores its VML button caption with an unclosed HTML line
break (`<br>`). XML parsing of the VML drawing part throws, and because the VML
shape reader now reads that part on open, the workbook is refused with `a
drawing part is not valid XML`. The file opened before VML control shapes were
read and still carries no cell data; an unreadable shape appearance must not
fail the workbook.

This restores the `workbook-viewing` requirement **A shape the product cannot
draw does not damage the sheet** and **An unreadable appearance never hides
data** for malformed legacy VML drawings.

## What Changes

- Normalize loose HTML void tags such as `<br>` in VML text boxes before XML
  parsing so captions keep line separation as spaces.
- If a VML part still cannot be parsed, skip its pictures and shapes instead of
  failing the workbook.
- Add a VML button test with `<br>` in its caption.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. A malformed VML part no longer prevents the workbook from opening.

## Impact

- `src/xlsx/drawing.ts`, `src/xlsx/shapes.ts`, `src/xlsx/images.ts` and
  `src/xlsx/vml.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: malformed shape
   appearance must not refuse a workbook that opened before.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: the `<br>` VML test fails before the
   fix with an XML parse error and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the xlsx VML shape reader changes.

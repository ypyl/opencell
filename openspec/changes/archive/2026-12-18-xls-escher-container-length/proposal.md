# Parse truncated legacy Escher containers (L0)

## Why

`SimpleWithImages.xls` has four embedded pictures. The first sheet
`MSODRAWING` record holds a `DgContainer` whose declared Escher length (440
bytes) is larger than that BIFF record's 162-byte slice; the remaining shape
records follow as separate `MSODRAWING` records. `parseEscher` currently stops
as soon as a declared length runs past the slice, so the first `SpContainer`
(the supported JPEG hourglass picture) is never visited. OpenCell shows only
the PNG drawing and silently omits that JPEG while LibreOffice shows all four.

This restores the `workbook-viewing` requirement **A picture the workbook
carries is drawn where the file puts it** for pictures inside an overlong
Escher container slice.

## What Changes

- When an Escher container (`ver` 15) declares a length beyond the available
  slice, parse its available children instead of abandoning the record.
- Keep strict handling for non-container records whose length overruns the
  slice, and stop after the clamped container.
- Add a legacy picture test with an overlong container around a picture
  `SpContainer` and assert the picture is read.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Legacy pictures inside a truncated drawing container now reach
`Sheet.images`.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a readable picture
   inside the file must be drawn rather than silently dropped.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: an overlong-container picture test
   fails before the fix because `images` is empty and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xls Escher parser changes.

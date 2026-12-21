# Read legacy xls pictures (L0)

## Why

The public comparison sample shows that the legacy reader never populates
`Sheet.images`. In `file-with-png-image.xls` the embedded PNG on Sheet1 is
missing; in `cell-borders.xls` the `100%` and `150%` sheets lose their embedded
border-sample screenshots; in `pictureOrder.xls` embedded picture/drawing frames
are absent. LibreOffice draws all of them.

This restores the `workbook-viewing` requirement **A picture the workbook
carries is drawn where the file puts it**: a workbook's raster pictures anchored
to cells must appear at their anchor and size, and a format the browser cannot
draw must still produce an image entry that contributes to the skipped-picture
notice.

## What Changes

- Collect global `MSODRAWINGGROUP`/`CONTINUE` records and parse the Escher
  `BStoreContainer` BLIPs into image data URLs (PNG/JPEG; unsupported formats
  become a picture with `src: null` so the existing notice counts them).
- Collect sheet `MSODRAWING`/`CONTINUE` records, find picture shapes by their
  `pib` property and `OfficeArtClientAnchor`, and convert the BIFF cell-anchor
  offsets into `SheetImage` positions and sizes.
- Enforce the existing picture count and byte limits while reading drawings.
- Add a synthetic BIFF8 test proving an anchored PNG picture reaches
  `Sheet.images` with anchored position/size and a PNG data URL.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

The legacy reader now fulfills the existing picture requirements instead of
returning an empty picture list for every `.xls` file.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: pictures in
   readable workbooks must already be drawn at the file's anchor.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a synthetic BIFF8 workbook with a
   drawing group BLIP and a sheet picture anchor fails before the change and
   passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal xls reader changes.

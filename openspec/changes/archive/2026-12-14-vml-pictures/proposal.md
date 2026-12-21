# A picture anchored in VML is counted (L0)

## Why

Yesterday's change made a sheet say how many pictures it could not draw, and the Formula
sheet of `a private sample workbook` still says nothing. The reason is one level lower than that
change looked: that picture is not in a drawing part at all. The sheet's relationships
point at `vmlDrawing1.vml`, the older form Excel still writes for a signature line, and
the reader only walked drawing parts. So the picture never became an image, the count
stayed zero, and the gap stayed unexplained.

```
xl/worksheets/_rels/sheet1.xml.rels    → vmlDrawing1.vml        (no drawing part)
xl/drawings/_rels/vmlDrawing1.vml.rels → ../media/image1.emf
vmlDrawing1.vml                        → one v:shape, a signature line, o:relid
```

This is a defect against the requirement the last change added: the interface SHALL tell
the user how many pictures it skipped on a sheet. A picture in VML is skipped.

## What Changes

- The reader looks for pictures anchored in the older VML form too, and reports each one
  with no source, which is what makes the sheet count it.
- The sentence the sheet shows names a form the viewer does not read rather than a format
  a browser cannot decode, because both reasons are now possible.

## Routing

0. **Does observable behavior change?** The count appears where the requirement says it
   must. Nothing else moves.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a workbook whose sheet points at a VML part
   with one picture reports one image with no source at the cell the anchor names.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/xlsx/images.ts` reads the shape's `imagedata` and its anchor.
- `src/App.tsx` rewords one sentence.
- No dependency. Nothing new is drawn: a VML picture still does not appear, it is only
  counted, and the proposal of the earlier change stays right about why.

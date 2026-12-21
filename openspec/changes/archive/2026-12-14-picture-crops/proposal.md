# A picture draws the part of it the file asks for (L0)

## Why

A workbook can crop a picture to a rectangle of its source, and `a picture-heavy workbook`
does: 16 of the 21 pictures on its first sheet carry an `<a:srcRect>` crop, several keeping
only a narrow strip of the original. This product ignores the crop and stretches the whole
source image into the frame the anchor gives, so every cropped photo, logo or banner draws
with its surroundings that the file removed.

The requirement already in the spec is that a picture is drawn where the file puts it, at
the width and height those rows and columns give it. The crop is part of what the file says
about the picture, so dropping it draws something the file does not describe.

## What Changes

- A picture with a crop draws only the part the file keeps.

## Routing

0. **Does observable behavior change?** It changes back to what the spec says.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a picture with a crop stores the crop as
   fractions, and the rendered picture's frame is smaller than the inner image it shows.
3. **Does anything outside the change depend on it?** No, so it is L0.

## Impact

- `src/model/types.ts` gains the crop on a placed picture.
- `src/xlsx/images.ts` reads `a:srcRect`.
- `src/ui/Grid.tsx` clips the picture to its frame.
- No dependency.

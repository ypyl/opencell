# Vertical turned labels draw in full (L0)

## Why

While comparing `forum-mso-en4-134670.xlsx` with LibreOffice, the Visual tab showed its
rotated row-3 headers clipped in opencell. Only fragments of the labels were visible, while
LibreOffice drew every label in full vertically.

This is a defect against **A cell whose text is turned draws it at that angle**: the text
was turned, but the rest of each label was clipped away by the flex shrinking and rotation
of the text box.

## What Changes

- Draw vertical turns (90° and -90°) with vertical writing modes so the label box has the
  right dimensions and lays out in full inside the cell, aligned like the cell's text.
- Keep the transformed span for other angles and stop it shrinking below its content width.
- Add a rotation test for a vertical label.

## Routing

0. **Does observable behavior change?** It restores the full text a turned cell is supposed
   to draw.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a rotation test proves the vertical writing
   mode is used, and the browser check on the sample file compares against LibreOffice.
3. **Does anything outside the change depend on it?** No.

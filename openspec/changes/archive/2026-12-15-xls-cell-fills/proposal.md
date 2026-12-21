# Legacy cell fills are read from the right bytes (L0)

## Why

`a legacy export template` paints a styled row and the table header row grey
(`rgb(192, 192, 192)`), including the empty cells across each row. LibreOffice draws those
grey bands; this product drew the legacy workbook as a plain white grid.

The legacy reader parsed the BIFF8 XF record's fill at the wrong offsets: it read the
pattern byte from byte 18 (which is the pattern colour index's low byte) and read the
colour from byte 16, part of the diagonal border colours. In BIFF8 the fill pattern is bits
26-31 of the 32-bit value at bytes 14-17, and the pattern colour index is the low seven bits
of the 16-bit value at bytes 18-19. A solid fill (`pattern === 1`) therefore never matched.

This is a defect against requirements the spec already makes: a cell keeps the background
fill the file assigns, and a legacy workbook opens like a modern one.

## What Changes

- Read the legacy XF fill pattern from bytes 14-17 and its pattern colour index from bytes
  18-19, so solid fills draw.
- Read MULBLANK's column span from its trailing last-column field and its styles from the
  bytes after the header, so the empty cells across a banded row get their style.
- Apply a ROW record's default XF to the empty cells in its column span, so a row whose
  fill comes from the row's default style draws across the row.

## Routing

0. **Does observable behavior change?** It restores the background fill the legacy file
   assigns, which the spec already promises.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test with a solid XF fill checks
   the resolved style fill.
3. **Does anything outside the change depend on it?** No.

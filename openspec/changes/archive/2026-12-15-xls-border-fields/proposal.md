# Legacy borders are read from the BIFF8 fields (L0)

## Why

The legacy reader parsed XF border line styles from bytes 12–13 and colours from bytes
14–17. In BIFF8 those bytes carry colour indices and fill/diagonal fields; the side styles
are bits of the 32-bit value at bytes 10–13 and the side colour indices sit in that value
and the next one at bytes 14–17. As a result several `.xls` samples drew wrong borders:
`a private legacy workbook` lost left/top borders and showed dotted navy and
heavy red/magenta lines where LibreOffice draws thin black borders; the painted matrix
cells in `a legacy sample workbook` lost left/top sides and drew heavy or dotted lines.

This is a defect against the cell-appearance requirement: cells must draw the borders the
file sets.

## What Changes

- Read border styles and side colour indices from the correct bits of the two 32-bit XF
  border fields.

## Routing

0. **Does observable behavior change?** It restores the borders and border colours the
   legacy files state.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a legacy reader test with an XF carrying four
   border styles and colours.
3. **Does anything outside the change depend on it?** No.

# Resolve legacy XF colours after the palette is read (L0)

## Why

Some `.xls` files write their `XF` style records before their custom `PALETTE`
record. `src/xls/read.ts` converts each `XF` into a resolved fill and border as
it parses it, while the default palette is still active. A later `PALETTE`
record updates only colours for styles read afterwards. In `BigOne.xls`, style
22 uses pattern colour index 10 and border colour index 11; the file's palette
defines them as white and gray, while the default palette gives red and green.
OpenCell draws the whole sheet red with green borders, while LibreOffice draws
plain white cells with standard gridlines.

This restores the `workbook-viewing` requirement **A cell keeps the appearance
the file gives it**: for a legacy workbook, the fill and borders must resolve
against the palette the file finally provides.

## What Changes

- Keep raw fill pattern/colour and border line/colour indices in parsed legacy
  `XF` records instead of resolving colours during the globals scan.
- Resolve font, fill and border colours against the finished palette when the
  workbook styles are built after globals finish.
- Add a legacy reader test where an `XF` precedes a `PALETTE` record and assert
  that the resolved fill and border use the custom palette colours.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing appearance requirement is restored for legacy workbooks
whose palette follows the styles.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: cell appearance
   must follow the colours the file describes, which already holds for modern
   workbooks and for legacy workbooks whose palette precedes their styles.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a synthetic BIFF workbook with an
   `XF` before a custom `PALETTE` fails the colour expectation before the fix
   and passes after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal legacy style scan changes.

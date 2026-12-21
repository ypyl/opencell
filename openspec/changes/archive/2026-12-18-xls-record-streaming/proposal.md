# Stream legacy BIFF records instead of stopping at 500,000 (L0)

## Why

`BigOne.xls` holds 65,535 rows × 27 columns, 1,835,244 BIFF records in all.
The legacy reader's `walk` collects records into an array and stops at
`records.length < 500_000`, so the viewer silently shows only through row
17,856 (about 20% of the value cells) and offers no notice. LibreOffice reaches
row 65,535.

This restores the `workbook-viewing` requirement **A file beyond the limits is
refused, never shown in part**: the reader must either read the whole sheet or
refuse it, never stop partway through a file that is within the limits.

## What Changes

- Replace the array-returning BIFF record walker with an async generator that
  yields one record at a time, without an arbitrary record-count cap.
- Read globals and each sheet directly from that stream, keeping the legacy
  comment `TXO`/`CONTINUE` handling as a small in-place state instead of
  look-ahead over a materialised array.
- Add a legacy-reader test with more than 500,000 records proving a cell after
  the old cap is still read.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Full reading within the existing limits is restored.

## Impact

- `src/xls/read.ts` and `src/xls/read.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a workbook within
   the limits must be read completely; the 500,000-record array cap was silently
   truncating a valid sheet.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a synthetic BIFF8 sheet with
   500,000 records before its value cell fails under the old cap and passes when
   records stream.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal legacy record scan changes.

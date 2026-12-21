# Support elapsed-time number formats (L0)

## Why

`pictureOrder.xls` stores time cells with `[h]:mm` and
`[Red]\-[h]:mm;[Blue]\+[h]:mm`. OpenCell shows `:01` or `-:01` while
LibreOffice shows `0:00`. `stripBrackets` deletes the `[h]` elapsed-hour token
before the formatter sees it, leaving `:mm`; `formatDate` then treats `mm` as a
month instead of minutes.

This restores the `workbook-viewing` requirement **A number shows the way the
file formats it** for elapsed hours, minutes and seconds.

## What Changes

- Preserve `[h]`, `[m]` and `[s]` elapsed tokens through bracket cleanup instead
  of deleting them with colour and locale brackets.
- Teach the date/time formatter to emit elapsed hours, total minutes or total
  seconds (with `[h]:mm` still treating the following `mm` as minutes).
- Add formatter tests for `[h]:mm` at zero and beyond 24 hours, and for a
  coloured negative/positive elapsed-time section format.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Elapsed-time format codes now display the time as their format describes.

## Impact

- `src/number/format.ts` and `src/number/format.test.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No package API change.

## Routing

0. **Does observable behavior change?** No requirement moves: a time format must
   display its time according to the format code the file gives it.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: formatter tests for `[h]:mm` and a
   two-section elapsed format fail before the fix and pass after.
3. **Does anything outside the change depend on it?** No public package API or
   external system; only the internal number formatter changes.

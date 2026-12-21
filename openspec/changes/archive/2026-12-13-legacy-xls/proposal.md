# A legacy .xls workbook opens (L1)

## Why

Half the corpus is `.xls`, and every one of those files is refused today. A folder
of old reports, an export from a bank, a spreadsheet someone kept since 2003: all
of it is invisible to a product named for opening workbooks. ADR 0001 already
decided this reader would exist; this change writes it.

## What Changes

- A `.xls` workbook opens and shows its sheets, values, appearance, number
  formats, merged ranges, sizes and frozen panes, the way a `.xlsx` does.
- The product tells the two formats apart by looking at the bytes, so the file
  picker and the reader do not depend on the extension.
- A file that carries a spreadsheet extension but is not a workbook, such as an
  HTML table saved as `.xls`, is refused with a message that says so.
- An encrypted workbook is refused with a message that says it is encrypted.
- A workbook older than Excel 97 is refused with a message that names the version
  it is.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the workbooks it opens now include the legacy format.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains three requirements and their
  scenarios at archive.
- New code: a compound-file reader, a record reader for the legacy format, and a
  sniffer that picks the reader from the first bytes.
- `README.md` stops calling the legacy reader "next".
- `REPO-FACTS.md` records what the corpus twins showed.
- No dependency is added. ADR 0001 named SheetJS as the fallback if this costs
  more than it is worth; the corpus will say whether that fallback is needed.

## Routing

0. **Does observable behavior change?** Yes. A `.xls` file that was refused now
   draws. It extends `workbook-viewing`.
1. **Can it be undone easily?** Yes. One commit removes the reader and the picker
   goes back to refusing the format.
2. **Can a machine prove it correct?** Yes, and the corpus is unusually good here:
   `a private legacy workbook` and `a private modern workbook` are the same document in both formats, so the two
   readers can be compared cell for cell. A hand-built compound file covers the
   error paths without needing a fixture.
3. **Does anything outside the change depend on it?** No. The record shapes are
   internal and live in `design.md`.

## Out of scope

- Writing a `.xls` back to disk.
- Excel 95 and older, which use a different record set.
- Excel 4.0 worksheets, `.xlsb`, and password-protected files.
- Charts, images, comments, and data validation in the legacy format.
- Formula recalculation, in either format.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/legacy-xls/specs/workbook-viewing/spec.md sha256:d1644202c4d3320e363fb737d58f61356c5e389fb2785647e78cea5c84fe5279
- Artifact: openspec/changes/legacy-xls/proposal.md sha256:f53ef070e4f655d8ac0e2e8f0b04fdf870aee38fd56a5d45599b74a68a63e1fa
- Words: "(none)"
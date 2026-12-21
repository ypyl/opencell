# An edited workbook can be saved as a new file (L2)

## Why

The product edits a cell and cannot keep the edit. A workbook that accepts a correction
and then loses it is a demo. Saving is the last feature the product description implies
and the first one whose failure mode is data.

## What Changes

- An edited workbook can be saved, as a new file the user chooses.
- Only the entries whose cells changed are rewritten. Every other entry travels through
  byte for byte, so charts, pictures, VBA and anything else the product never parsed
  survives untouched.
- The original file is never written to.
- A cell the writer cannot rewrite safely keeps its old value, and the save says so
  rather than pretending the edit landed.

## Capabilities

### New Capabilities

- `workbook-saving`: writing an edited workbook to a new file, and what is preserved
  and refused in the process.

## Impact

- A new capability spec at `openspec/specs/workbook-saving/spec.md`.
- [ADR 0002](../../../adr/0002-write-a-copy-never-the-original.md) supersedes the part of
  [ADR 0001](../../../adr/0001-own-the-file-readers.md) that put writing out of scope.
- New code: a zip writer, a sheet-part rewriter for cell values, and a save path in the
  application.
- `README.md` loses the line that says there is no save, and `CHANGELOG.md` gains an
  entry.
- No dependency is added. `CompressionStream('deflate-raw')` writes the entries.

## Routing

0. **Does observable behavior change?** Yes. A user can keep an edit.
1. **Can it be undone easily?** The decision is: the product writes a new file and
   never the original, so a bad write costs a bad download. Reverting the commit
   removes the feature without touching any file.
2. **Can a machine prove it correct?** Yes for the round trip: save a workbook with one
   edited cell and read it back with the reader, asserting the edit and every other part
   byte for byte. Proving it opens in Excel is not something a test can do, which is why
   the rehearsal reads the result with a second tool.
3. **Does anything outside the change depend on it?** ADR 0001, which is why this is L2
   and writes a superseding decision first.

## Out of scope

- Writing the legacy `.xls` format, whose record stream cannot be rewritten safely
  without reimplementing Excel's writer.
- Adding a cell that did not exist, and deleting a cell. Both change the shape of the
  sheet part rather than a value in it.
- Editing a formula cell, which is still refused before an edit starts.
- Preserving a workbook's recalculation state. Excel recalculates on open; the product
  does not, so a saved formula keeps its old cached value until Excel refreshes it.
- Autosave, in-place save, version history.

## Approval

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: adr/0001-own-the-file-readers.md sha256:d3bf9ba6f973233caaba91ef703b615ba1e1303064d5b298d3d316446f2e62ff
- Artifact: adr/0002-write-a-copy-never-the-original.md sha256:0e0ab22d221f7caf8fcb4ec305b1a8af23f1fa89cc0b4c436220e5ae96a572c5
- Artifact: openspec/changes/save-a-copy/proposal.md sha256:e3a06926d74b27d2aac0bda4563c136186a165d943079f27f67471874447802d
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/save-a-copy/specs/workbook-saving/spec.md sha256:e3d4876abff3a188e1bb4eb82037cebc3dc9cc2a4f8ef280471f792a8097e38a
- Artifact: openspec/changes/save-a-copy/proposal.md sha256:e3a06926d74b27d2aac0bda4563c136186a165d943079f27f67471874447802d
- Words: "(none)"
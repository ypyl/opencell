# A user opens a workbook and sees its cells (L1)

## Why

The scaffold builds and opens nothing. Until a workbook appears on screen there
is nothing to look at, nothing to test against a real file, and no reader to
grow. This is the first change that does the thing the product is named for.

## What Changes

- A file chosen from the device is read in the tab and its first sheet appears.
- Every populated cell shows at its own row and column with the value the file
  stores: text, numbers, booleans and errors.
- A cell holding a formula shows the value the file stored beside it, not the
  formula text.
- The sheets the file marks visible are listed in workbook order and the user can
  switch between them.
- A large sheet opens without drawing every cell, and the row and column headers
  stay in view while scrolling.
- A file beyond a documented limit is refused with a message, never shown in
  part.
- Nothing about the workbook leaves the tab.

## Capabilities

### New Capabilities

- `workbook-viewing`: opening a workbook from the device, showing the cells of
  its sheets, and staying usable on a large one.

## Impact

- `openspec/specs/workbook-viewing/spec.md` is created at archive.
- New code: a container reader, a workbook reader, a sheet model, and a
  grid that draws the model.
- A fixture harness that reads the corpus outside the repository and skips when
  it is absent, so CI stays green anywhere.
- `README.md` status line and `CHANGELOG.md` move from "opens nothing" to what a
  user can do.
- `REPO-FACTS.md` records where the corpus lives and how a test finds it.
- No dependency is added. The platform supplies the decompression and the XML
  parser, per ADR 0001.

## Routing

0. **Does observable behavior change?** Yes. A user can open a workbook and read
   its cells, and a new capability, `workbook-viewing`, comes into existence.
1. **Can it be undone easily?** Yes. One commit removes the reader and the grid;
   nothing is stored and nothing is published.
2. **Can a machine prove it correct?** Yes, and it is built before the parser: a
   model test per requirement against a fixture, a rendering test that counts
   drawn cells, and a test that the network is untouched.
3. **Does anything outside the change depend on it?** No. There is no schema, no
   API, no permission model and no published contract. The model shape is
   internal and lives in `design.md`.

## Out of scope

- Cell appearance. Fonts, fills, borders and alignment are the next change, so
  every cell draws in the default style.
- Number formats. A date shows the serial number the file stores, so
  `2025-01-15` appears as `45672` until the next change. That is expected here
  and called out in the changelog.
- Merged ranges and frozen panes. The next change after that.
- The legacy `.xls` reader, which needs a different container.
- Editing, saving, charts, images and hidden-column handling.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/open-a-workbook/specs/workbook-viewing/spec.md sha256:8f9de50817faa6fbe1f1d9c49cb31fcd73a83e1544c086038447338fbb617516
- Artifact: openspec/changes/open-a-workbook/proposal.md sha256:c74e18610036e61fe8fcda602df05f4b91cdc3d43b8ac60be31a3fb11848c409
- Words: "(none)"

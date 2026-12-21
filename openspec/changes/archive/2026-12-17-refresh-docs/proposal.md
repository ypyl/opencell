# Refresh the repository's public docs (L0)

## Why

`README.md` and `src/formats/README.md` still contain scaffold-era statements
that contradict the shipped product. The README says the product cannot save a
workbook while the demo app has Save a copy, says the viewer saves like the demo,
and says `openspec/specs/` is empty. The formats guide says its reader folders
are empty, names wrong paths and says readers never touch the DOM.

## What Changes

- Make `README.md` state that the published viewer keeps edits in memory and
  exposes no save API, while the demo app provides Save a copy through its
  internal writer.
- Correct the README's description of the formats and the durable specs.
- Rewrite `src/formats/README.md` for the actual `src/xlsx`, `src/xls` and
  `src/html` readers and their use of the platform's DOM parsers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Product behavior and requirements are unchanged; only documentation is
corrected.

## Impact

- `README.md` and `src/formats/README.md`.
- No source, test, specification, dependency or package contract changes.

## Routing

0. **Does observable behavior change?** No. Only repository prose changes.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: the statements match the existing
   package tests, specs and reader paths, and the documentation checks pass.
3. **Does anything outside the change depend on it?** No public API or external
   contract changes.

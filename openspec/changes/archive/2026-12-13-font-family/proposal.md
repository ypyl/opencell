# A cell draws in the font the file names (L1)

## Why

Every cell currently draws in the interface font at the file's size and weight. A
workbook set in Calibri, in a monospaced face, or in a display font comes out in the
wrong one, and the difference is visible in the first second of looking. It is the
cheapest remaining fidelity gap.

## What Changes

- A cell draws in the font family the file names for it.
- When the machine does not have that font, the cell falls back to a plain
  sans-serif and still draws.
- The legacy format's font records are read the same way, so both formats agree.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: the appearance a cell keeps now includes the font family.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains the family in the appearance
  requirement, and one scenario for a font the machine lacks.
- The resolved style gains one field, so the interning already in place dedupes it.
- Both readers report the family; the grid applies it with a fallback.
- `CHANGELOG.md` gains an entry.
- No dependency is added, and no font is downloaded: a family the machine has, or
  a sans-serif.

## Routing

0. **Does observable behavior change?** Yes. Text draws in a different face.
1. **Can it be undone easily?** Yes. One commit drops the field and everything
   returns to the interface font.
2. **Can a machine prove it correct?** Yes. A test reads a named family from a
   hand-built workbook and asserts the cell's computed style carries it with a
   fallback.
3. **Does anything outside the change depend on it?** No.

## Out of scope

- Downloading or bundling a font. The product uses what the machine has.
- The font a *theme* names, as opposed to a font a cell format names.
- Rich text runs that carry their own font inside one cell, which are still joined.
- Font substitution tables that Excel keeps for missing fonts.

## Approval

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-13
- Artifact: openspec/changes/font-family/specs/workbook-viewing/spec.md sha256:1da712f2cd94813a47300cd458d2dbf731ddf99711f2caf293508c4e29d1b1b4
- Artifact: openspec/changes/font-family/proposal.md sha256:6aea9660bd94c2897fd87e66c4e3912ba2ad5a1d5c8c0c8f19909f44b4efd09a
- Words: "(none)"
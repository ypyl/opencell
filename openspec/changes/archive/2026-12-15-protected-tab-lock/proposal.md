# A protected sheet's tab shows a lock (L1)

## Why

`a private workbook` protects one of its sheets.
LibreOffice marks its tab with a lock icon before the sheet name and draws the tab in the
neutral chrome rather than the sheet's tab colour. This product draws no lock and fills the
tab green like the other coloured sheets, so a reader cannot see which sheet is protected.

The workbook records the state in the sheet part's `sheetProtection` element.

## What Changes

- Read whether a sheet's protection is on.
- A protected sheet's tab draws a lock beside its name and uses the neutral tab chrome
  instead of its tab colour or underline.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: a sheet tab's colour requirement gains the protected-sheet exception
  and a scenario for the lock.

## Impact

- `openspec/specs/workbook-viewing/spec.md` changes the sheet-tab colour requirement and
  adds one scenario.
- `src/model/types.ts` and `src/xlsx/read.ts` carry a sheet's protection state;
  `src/App.tsx` draws the lock and neutral tab on a protected sheet.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: protected sheet tabs show a lock and stop
   being filled with their tab colour.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a reader test for protection and App tests for
   the lock and neutral tab.
3. **Does anything outside the change depend on it?** No; only the existing sheet-tab
   requirement is extended.

## Out of scope

- Refusing edits on protected cells; this change marks the tab only.
- Reading sheet protection from legacy `.xls` files, which stays with the other documented
  legacy gaps.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/protected-tab-lock/specs/workbook-viewing/spec.md sha256:9484a978fd4ead6a78f27934f0b5e8eede3982ba6530475c577911b9f44a3bb9
- Artifact: openspec/changes/protected-tab-lock/proposal.md sha256:d89de2610d196776d2f3e99ea11ff722ca0245c9a801ba847dccd87a9cf45d27
- Words: "(none)"

# Open the active sheet a workbook names (L1)

## Why

Workbooks can store which sheet was active when saved. `test_excel.xlsx` marks
`Timeline1` active and `excel_test_doc_mac_v_2004.xls` marks `Sheet2` active,
but the viewer always opens the first sheet. LibreOffice opens the sheet each
file marks as active.

## What Changes

- The workbook model records the active sheet index when the file names one,
  for both modern workbooks (`workbookView@activeTab`) and legacy workbooks
  (`WINDOW1` current tab).
- The viewer opens that sheet when it is visible, and falls back to the first
  visible sheet when the file names none or names a hidden sheet.
- The durable `workbook-viewing` requirements for opening a workbook and the
  embedded viewer move from "first sheet" to the active sheet with that
  fallback.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: opening a chosen or host-supplied workbook displays its
  named active sheet when visible, otherwise its first visible sheet.

## Impact

- `openspec/specs/workbook-viewing/spec.md` through the delta spec.
- `src/model/types.ts`, `src/xlsx/read.ts`, `src/xls/read.ts`,
  `src/ui/viewer-state.ts`.
- Reader tests in `src/xlsx/read.test.ts` and `src/xls/read.test.ts`, viewer
  tests in `src/App.test.tsx` and `src/ui/OpencellViewer.test.tsx`,
  `src/test/workbook-builder.ts`.
- `CHANGELOG.md` gains an Unreleased entry. No public package API change.

## Routing

0. **Does observable behavior change?** Yes: opening a workbook now displays
   the sheet the file marks as active instead of always its first sheet. The
   durable `workbook-viewing` spec moves with it.
1. **Can it be undone easily?** Yes, one commit with no data or contract change
   beyond the spec update.
2. **Can a machine prove it correct?** Yes: reader tests assert the active index
   from xlsx and xls files, and component tests show the active sheet, the hidden
   active-sheet fallback, and the existing no-active-sheet first-sheet behavior.
3. **Does anything outside the change depend on it?** The durable
   `workbook-viewing` spec is the contract and is updated by this change. No
   public package API or external system depends on it.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-18
- Artifact: openspec/changes/honor-active-sheet/specs/workbook-viewing/spec.md sha256:6ffb873f49870102e2fb0a4f273783ec21468c038386b9988f77b382b61ea8ef
- Artifact: openspec/changes/honor-active-sheet/proposal.md sha256:21e676b42990aec7c62132c9a06a734277bf3351e1b7483512df86ed80145231
- Words: "(none)"

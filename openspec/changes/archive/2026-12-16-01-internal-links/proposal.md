# Internal sheet links open their target sheet and cell (L1)

Goal: `workbook-interactions` — make workbook interactions that spreadsheet
apps provide work in the viewer. Child 1 of 4; expected order: `01-internal-links`,
`02-cell-comments`, `03-data-validation-lists`, `04-auto-filter-controls`.

## Why

The Summary tab of a real workbook links each service name to that service's
sheet, but opencell draws those cells as blue underlined text that does nothing
when clicked. LibreOffice switches to the named sheet and cell.

## What Changes

- Read an internal hyperlink whose target is another cell in the same workbook,
  including quoted sheet names and escaped quotes.
- Draw it as a link and, when followed, switch to the target sheet, select the
  target cell and bring it into view.
- Leave a link whose target sheet is unknown or hidden, or whose cell lies
  outside the sheet, as plain text so nothing clickable is built from it.
- External links, safe scheme filtering, host highlights, search and editing
  keep their current behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workbook-viewing`: adds internal hyperlinks that open another sheet's cell,
  with invalid or hidden targets treated as plain text.

## Impact

- `src/model/types.ts`, `src/xlsx/links.ts`, `src/xlsx/read.ts`,
  `src/ui/Grid.tsx`, `src/ui/ViewerBody.tsx` and their tests.
- `openspec/specs/workbook-viewing/spec.md` gains the internal-link
  requirement at archive; `CHANGELOG.md` gains an entry.
- No new dependency, no public prop or declaration change.

## Routing

0. **Does observable behavior change?** Yes: internal links become clickable
   and switch sheet, selection and view to their target cell.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   published API change.
2. **Can a machine prove it correct?** Yes: reader tests validate and reject
   internal locations; component tests follow links across and within sheets,
   check quoted names, and verify invalid targets stay plain text.
3. **Does anything outside the change depend on it?** No public contract
   changes beyond the existing viewing behavior documented in
   `openspec/specs/workbook-viewing/spec.md`. The change is L1.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/01-internal-links/specs/workbook-viewing/spec.md sha256:94884a5809fea45d019703b422ffbbeb65da59f7bcc517592bd68421b5c20c5f
- Artifact: openspec/changes/01-internal-links/proposal.md sha256:4bac875c14a3ae5fe35870ea314c632c54bf3a41871e9c9b6b599d2ea2fe8c19
- Words: "(none)"

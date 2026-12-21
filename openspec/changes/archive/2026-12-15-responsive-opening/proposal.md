# Keep the page responsive while a workbook opens (L1)

## Why

`a very large workbook` has 4,006,074 populated cells in a 137 MB worksheet XML part (19 MB compressed).
Opening it in the browser froze the main thread for about 53 seconds before the sheet appeared:
a 50 ms heartbeat recorded only ticks at 50 ms, 53,022 ms and 53,169 ms. In the test environment
the same read ran out of heap after 34 seconds.

Two things cause this. The `xlsx` reader hands the whole 137 MB worksheet XML to `DOMParser`,
building a large DOM in memory, and then walks all four million cells synchronously in one task.
The app also clears the old workbook without showing a loading state, so the blocked page looks
hung. A Web Worker alone would not fix it cleanly: workers have no `DOMParser`, and copying four
million cells back to the page would itself block the main thread.

## What Changes

- Show that a workbook is opening while it is read, instead of leaving the page looking idle.
- Read the worksheet's rows and cells with a streaming scanner over the XML text instead of a
  full DOM, and keep the DOM parse only for the worksheet's small metadata shell.
- Yield to the page between chunks of sheet parsing so the page keeps handling input and drawing
  while a large workbook is read.
- Choosing another workbook while one is still opening cancels the earlier read and opens the
  newer choice; an aborted read does not show an error or replace the newer workbook.
- Keep the workbook model unchanged and keep the existing limits and XML safety checks.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: adds the requirement that opening a workbook keeps the page responsive,
  shows an opening state, and lets a newer choice replace one still opening.

## Impact

- `openspec/specs/workbook-viewing/spec.md` gains one requirement and three scenarios.
- `src/xlsx/read.ts` reads sheet rows through a new streaming sheet-data scanner and checks an
  abort signal between chunks; `src/App.tsx` gains opening state and cancellation.
- No dependency, worker, outbound request or model change is added.
- `CHANGELOG.md` gains a line. Tests cover the scanner, the loading state and replacement.

## Routing

0. **Does observable behavior change?** Yes: a large workbook now opens while the page stays
   interactive and shows an opening state, and a newer file choice replaces one still opening.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a reader test proves the event loop runs while a large
   sheet is parsed; an app test proves the opening state appears and a newer choice wins; existing
   reader tests prove parsed cells, styles, limits and safety are unchanged; a browser heartbeat
   on `a very large workbook` proves the main thread is no longer held for the read.
3. **Does anything outside the change depend on it?** No dependency or external contract; the
   product spec gains the behavior with this change.

## Out of scope

- Moving the reader to a Web Worker or changing the workbook model.
- A progress percentage or a Cancel button.
- Making `a very large workbook` load instantly; four million cells still take time to read, but the page
  stays responsive while they do.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/responsive-opening/specs/workbook-viewing/spec.md sha256:ddfee4c5c358052f420986c2466851e3f8b89ac5bfee5bcfc9bd4c9e25f34bcf
- Artifact: openspec/changes/responsive-opening/proposal.md sha256:11b38f65fcced553a3baca0804fe45824a92320e314a438a9ea4290ee4b5a895
- Words: "(none)"

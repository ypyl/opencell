# Legacy and HTML reads keep the page responsive (L0)

## Why

The opening-responsiveness requirement says a workbook within the product's limits
opens without freezing the page and a newer choice replaces one still opening. Only the
`.xlsx` reader received the abort signal and yielded; the legacy `.xls` reader and the
Excel HTML table reader stayed synchronous. A large `.xls` or HTML export still held the
main thread for the whole read, and choosing another workbook could not cancel it.

This is a defect against the requirement **Opening a workbook keeps the page responsive**:
choosing another workbook before the first finishes shall open the newer choice, and a
workbook within the limits shall open without freezing the page.

## What Changes

- Pass the read signal through `readWorkbook` to the legacy and HTML readers.
- Make both readers yield to the event loop between chunks of work and stop when the
  signal aborts, as the `.xlsx` reader already does.
- Add tests for yielding and cancellation in both formats.
- Known limit: the HTML part is still parsed by the browser's DOM parser in one task,
  recorded as a `shortcut:` in the HTML reader until a large HTML export appears in the
  corpus.

## Routing

0. **Does observable behavior change?** It restores the behaviour the opening-responsiveness
   requirement already promises for every workbook format.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: tests schedule a heartbeat and abort a large
   legacy and HTML workbook while it is read.
3. **Does anything outside the change depend on it?** No.

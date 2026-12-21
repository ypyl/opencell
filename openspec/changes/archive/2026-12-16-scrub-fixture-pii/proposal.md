# Remove personal data from the HTML corpus test (L0)

## Why

The committed HTML corpus test asserts a real person's name and two email
addresses copied from an external fixture, so publishing the repository would
expose personal data in source and history.

## What Changes

- Replace the fixture-specific person name and email assertions with generic
  checks that the cell has text, the link displays an email address, and the
  hyperlink is a `mailto:` target.
- Keep the structural assertions for sheet name, gridlines, underline, header
  style, merges, row height and column width.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The viewer's link behavior is unchanged; this only removes personal data
from a test assertion.

## Impact

- `src/html/corpus.test.ts` only. The corpus file stays outside the repository.
- Historical commits still contain the old values until the history scrub that
  precedes publishing.

## Routing

0. **Does observable behavior change?** No. The reader still reads the same
   fixture and the test still covers the same behavior.
1. **Can it be undone easily?** Yes, in one commit, with no data or contract
   change.
2. **Can a machine prove it correct?** Yes: the existing corpus test still runs
   and passes when `OPENCELL_FIXTURES` is set, and the committed source contains
   none of the personal values.
3. **Does anything outside the change depend on it?** No. No requirement or
   public contract changes; the work rests on keeping personal data out of the
   repository.

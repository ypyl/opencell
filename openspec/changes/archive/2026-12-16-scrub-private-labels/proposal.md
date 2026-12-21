# Remove remaining private cell labels (L0)

## Why

A few labels and version headings copied from private workbooks remained in
ADRs, archived change records and test fixtures. Publishing them would expose
internal document content even though workbook names were already removed.

## What Changes

- Replace the remaining private cell labels, version headings and dates with
  neutral sample text in tracked docs and tests.
- Recompute the affected archived approval hashes so the gate still verifies.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Behavior and specs are unchanged.

## Impact

- `adr/0004`, affected archived proposals/tasks, `src/ui/ChartChrome.test.tsx`
  and `src/ui/MergedRuns.test.tsx`.
- Historical commits still carry the old labels until the history rewrite.

## Routing

0. **Does observable behavior change?** No. Test fixtures keep the same
   structure with neutral labels.
1. **Can it be undone easily?** Yes, in one commit, with no product code or
   data change.
2. **Can a machine prove it correct?** Yes: greps find none of the labels and
   the full test suite and gate verification pass.
3. **Does anything outside the change depend on it?** No. No requirement or
   public contract changes.

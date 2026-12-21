# Repair control characters in CHANGELOG workbook names (L0)

## Why

Several `CHANGELOG.md` entries contain form-feed and tab control characters in
workbook names where a leading `f` or `t` was lost, so the rendered changelog
shows names such as `ile_example_XLS_10.xls` and `extstat-test-matrix.xls`.
Publishing that file would show corrupted names on the repository page.

## What Changes

- Replace the form-feed and tab control characters in `CHANGELOG.md` with the
  intended filenames `file_example_XLS_10.xls` and `textstat-test-matrix.xls`.
- Leave all other changelog wording and entries unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Only changelog prose is repaired.

## Impact

- `CHANGELOG.md` only. No source, test, spec or package contract changes.

## Routing

0. **Does observable behavior change?** No. Only a tracked documentation
   correction.
1. **Can it be undone easily?** Yes, one commit with no data or contract change.
2. **Can a machine prove it correct?** Yes: a control-character scan finds none
   in tracked text files and the rendered names contain no invisible breaks.
3. **Does anything outside the change depend on it?** No public API or external
   contract changes.

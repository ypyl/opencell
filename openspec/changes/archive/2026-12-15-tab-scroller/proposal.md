# The sheet tabs stay on one line and scroll horizontally (L1)

## Why

A workbook with many sheets, like a private workbook with its thirteen, wraps the tab strip onto a
second line. Two lines of tabs eat vertical space from the grid and leave the second row
starting at the left margin under the first, which is hard to scan. Excel and LibreOffice
keep the tabs on one row and let them run off the edge.

Mantine's `Scroller` component is made for this: placed inside `Tabs.List` it keeps the tabs
on one line and adds scroll controls when the list is wider than the window.

## What Changes

- The sheet tabs sit on one line; when they do not all fit, the strip scrolls horizontally
  with Mantine's Scroller controls instead of wrapping onto another line.
- Each tab keeps its name and its colour bar.

## Capabilities

### Modified Capabilities

- `cell-editing`: the requirement that the sheet tabs sit below the grid gains the single
  line and horizontal scrolling.

## Impact

- `openspec/specs/cell-editing/spec.md`: one requirement sentence and one scenario added.
- `src/App.tsx` wraps the tabs in `Scroller` from `@mantine/core`. No dependency is added:
  it ships with Mantine.
- `CHANGELOG.md` gains a line.

## Routing

0. **Does observable behavior change?** Yes: a tab strip that wrapped now stays on one line
   and scrolls.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: the tabs for a workbook with many sheets are
   drawn inside a Scroller whose container is one line tall.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/tab-scroller/specs/cell-editing/spec.md sha256:6291aa3890ade9a7c889ea00e8cb7fe816f913c6ca1727599de834b75dcaacab
- Artifact: openspec/changes/tab-scroller/proposal.md sha256:122b442e1cec0d644c05bb411c4f9051f34e27a5d06db1f31e0f19f26e049431
- Words: "(none)"

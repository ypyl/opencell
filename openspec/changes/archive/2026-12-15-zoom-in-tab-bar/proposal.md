# The zoom controls share the tab bar (L1)

## Why

The zoom controls float over the bottom-right corner of the grid, on top of the last rows of
the sheet, and the tab scroller beside them spans the whole window width. The two belong to
the same bar, as the status bar of a spreadsheet puts them: tabs on the left, zoom on the
right. Then the scroller ends where the controls begin, and nothing sits on top of cells.

## What Changes

- The zoom controls move from an overlay on the grid into the bottom bar, to the right of the
  tab scroller.
- The tab scroller takes the remaining width and the zoom controls take a fixed end of the
  bar.

No requirement moves: the tabs stay below the grid and the zoom controls stay in the bottom
right corner. This is a layout change whose fit only a person can judge.

## Routing

0. **Does observable behavior change?** A restyle of where two existing controls sit.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** A test can prove the controls share a row with the
   tabs, but whether the bar looks right is a judgement.
3. **Does anything outside the change depend on it?** No.

The second answer lifts it above L0, so it is L1 with `skip_specs`: the proposal is the whole
change and the gate is the whole review.

## Approval

- Gate: L1 whole change
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/zoom-in-tab-bar/proposal.md sha256:cb3fb76e4dfeca8f1a659a246bbe06f96215fbe9c4f9cfd8f2aa640965716969
- Words: "(none)"

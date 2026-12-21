# Frozen panes paint the sheet paper (L0)

## Why

The four grid panes are separate absolutely positioned boxes. Only the scrolling pane carries
the white paper background; the frozen row, frozen column and frozen-corner panes were
transparent. When a frozen cell has no fill of its own, the dark application chrome shows
through instead of white paper. In `a private legacy workbook` the frozen header
row appears dark behind black text, where LibreOffice draws it on white paper.

This is a defect against the cell-appearance requirement: the sheet is drawn on paper white.

## What Changes

- Give the frozen row, frozen column and frozen corner panes the same white paper
  background as the scrolling pane.

## Routing

0. **Does observable behavior change?** It restores the paper surface the frozen cells
   already promise; no requirement moves.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a frozen-pane test checks each pane has the
   paper background.
3. **Does anything outside the change depend on it?** No.

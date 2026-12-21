# The value bar shows one line until it is asked to expand (L1)

## Why

A cell can hold several lines: a wrapped paragraph, or text with line breaks typed inside it.
Today the value bar is a one-line input, so everything after the first break cannot be read in
it, and the bar cannot be made taller. A reader who selects a cell with a long wrapped value
sees the first line only, which is the problem the bar was added to solve.

Excel's formula bar is the pattern the user asked for: one line by default, the arrow keys
scroll through the lines of a multi-line value, and a chevron expands the bar into a box with
a scrollbar.

## What Changes

- The value bar is one line tall by default, whatever the value holds.
- With the bar focused, the up and down arrows move through the lines of a multi-line value.
- A chevron at the bar's right expands it to a taller box that wraps long lines and scrolls;
  the chevron collapses it again.
- Selecting another cell keeps the bar in whichever state it was left.

## Capabilities

### Modified Capabilities

- `cell-editing`: the requirement that the selected cell's value is readable gains the
  one-line default, arrow scrolling and the expanded state.

## Impact

- `openspec/specs/cell-editing/spec.md`: one requirement sentence changes and three scenarios
  are added.
- `src/App.tsx` draws the bar as a small component with a scroll container and a toggle;
  `src/App.test.tsx` reads the bar's text rather than an input's value.
- `CHANGELOG.md` gains a line. No dependency.

## Routing

0. **Does observable behavior change?** Yes: a multi-line value can be scrolled and the bar
   can expand.
1. **Can it be undone easily?** Yes, one commit.
2. **Can a machine prove it correct?** Yes: a value of three lines gives a bar one line tall,
   ArrowDown changes its scroll offset by a line, and the toggle makes it taller.
3. **Does anything outside the change depend on it?** No.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-15
- Artifact: openspec/changes/value-bar-lines/specs/cell-editing/spec.md sha256:0f4e889ce572c7ee8854156db4b4156f2ff57f8527a1a42a05a362a1f880328a
- Artifact: openspec/changes/value-bar-lines/proposal.md sha256:c32f6e27ffc59ae38b382275950439b9ba248e6dfa92002ac305277a1f24b0f6
- Words: "(none)"

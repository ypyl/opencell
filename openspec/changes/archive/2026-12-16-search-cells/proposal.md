# Search finds and highlights matching cells in the viewer (L1)

## Why

A reader who opens a workbook currently has to scroll and scan sheet by sheet to
find a value. The viewer already knows how to highlight cells for the host, so
finding text inside the viewer can use the same visible language and let the
reader jump straight to a match.

## What Changes

- The viewer gains a Find field that searches the visible sheets as the user
  types, ignoring case.
- Matching cells are highlighted on their sheet, the current match is marked
  distinctly, selected and scrolled into view, and the viewer reports the match
  count and current position.
- The user can move to the next or previous match; navigation wraps at the ends
  and switches sheets when the match lives on another sheet.
- Search covers the text each cell displays, including formatted numbers and
  dates, formula results and edits made in the viewer. Hidden sheets, hidden
  rows and hidden columns produce no matches.
- Host-supplied highlights stay in place while search highlights are shown and
  return unchanged when the search is cleared. Opening another workbook clears
  the search.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workbook-viewing`: adds viewer search, match highlighting, match navigation
  and search clearing behavior.

## Impact

- `src/ui/ViewerBody.tsx`, `src/ui/Grid.tsx`, `src/ui/viewer-state.ts`; a small
  search helper and its tests.
- `README.md` gains a short search note and `CHANGELOG.md` gains an Unreleased
  entry.
- `openspec/specs/workbook-viewing/spec.md` gains the search requirements and
  scenarios.
- No public prop or declaration change, no new dependency, and no change to
  readers, the model, saving or the demo's save behavior.

## Routing

0. **Does observable behavior change?** Yes: the viewer can now find and
   highlight matching cells, report match counts and move through matches across
   sheets.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   published API change.
2. **Can a machine prove it correct?** Yes: component tests cover matching
   rules, hidden content, highlighting, host-highlight coexistence, navigation,
   sheet switching, scrolling, counts and clearing.
3. **Does anything outside the change depend on it?** No. The package exports
   and props stay as they are, and the contract document is
   `openspec/specs/workbook-viewing/spec.md`. The change is L1.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/search-cells/specs/workbook-viewing/spec.md sha256:2ac974929bd5254aa3fa915ca3602592dc42fa25a9a8572a427f8250b84a01b4
- Artifact: openspec/changes/search-cells/proposal.md sha256:23e7194f63b7222a0b0f8644e6b83dcbf3089bdb962fa75ab65fb7e226bf2ee4
- Words: "(none)"

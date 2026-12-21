# Highlight sheet-qualified cell ranges in the viewer (L2)

ADR: [0009. Highlight sheet-qualified cell ranges in the viewer](../../../adr/0009-highlight-sheet-qualified-cell-ranges.md)

## Why

A host that searches a workbook or wants to point at a set of cells has no way to tell
`OpencellViewer` which cells to show. LibreOffice highlights search matches over the cells;
the published viewer can only show the workbook and its chrome. Highlight ranges are per
sheet, so a reference named by A1 coordinates alone is ambiguous when the workbook has tabs.

## What Changes

- `OpencellViewer` accepts an optional `highlights?: string[]` prop of sheet-qualified A1
  references such as `Sheet1!A1:A2` and `Sheet2!B3:B6`; quoted sheet names with spaces are
  accepted.
- The viewer highlights every cell in each valid range on its own sheet with a visible
  overlay that leaves cell values, styles and editing unchanged.
- The first valid range is focused: the viewer switches to its sheet, selects its top-left
  cell and scrolls it into view. The same range list contents do not refocus on a re-render;
  empty or absent highlights clear them.
- Invalid, unqualified or unknown-sheet entries are ignored, and ranges are clipped to the
  sheet bounds.

## Capabilities

### Modified Capabilities

- `workbook-viewing`: adds host-supplied highlighted cell ranges, their sheet ownership,
  focus behavior and the public prop contract.

## Impact

- `adr/0009-highlight-sheet-qualified-cell-ranges.md` records the syntax and behavior.
- `openspec/specs/workbook-viewing/spec.md` gains the highlight requirements and scenarios.
- `src/ui/highlights.ts` adds the range parser and resolver; `src/ui/OpencellViewer.tsx`,
  `src/ui/ViewerBody.tsx`, `src/ui/Grid.tsx` and `src/ui/viewer-state.ts` carry the prop,
  highlight rectangles and focus request.
- `src/ui/OpencellViewer.tsx` types and generated declarations gain the optional prop;
  `README.md` and `CHANGELOG.md` gain the usage and entry.
- No new dependency, no change to readers, model, saving or the demo's save behavior.

## Routing

0. **Does observable behavior change?** Yes: a host can supply sheet-qualified ranges and
   the viewer highlights them and focuses the first range on the sheet.
1. **Can it be undone easily?** Yes, in one commit; removing the optional prop and overlay
   returns the viewer to its previous behavior and existing consumers are unaffected.
2. **Can a machine prove it correct?** Yes: parser tests cover syntax and malformed input;
   component tests cover highlighting ranges on sheets, ignoring unqualified/unknown ranges,
   first-range sheet switch, selection and scroll, tab switching, clearing and editability,
   and the package type check covers the new prop.
3. **Does anything outside the change depend on it?** Yes: `OpencellViewer` is the published
   npm component contract, and its optional prop and declaration surface change. That is why
   this is L2 rather than L1; no data or version is published by the change.

## Out of scope

- Selecting several cells at once as the grid selection; the viewer keeps one selected cell.
- Searching text inside the viewer, case or whole-word options, and next/previous result
  navigation.
- Adding highlights inside the workbook, conditional formatting or save output.
- Editing highlights in the demo app; the demo stays on its file-only viewer.

## Approval

- Gate: L2 ADR
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: adr/0009-highlight-sheet-qualified-cell-ranges.md sha256:bf853c523ac22b82b2224fc048163f4b7c84050abcb86cd690b2a66d27f7a38a
- Artifact: openspec/changes/highlight-ranges/proposal.md sha256:5366c32a513d431301696b86fd906d2fbad006ae538b8f6160fe65ec33ea58c4
- Words: "(none)"

## Approval

- Gate: L2 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/highlight-ranges/specs/workbook-viewing/spec.md sha256:e6c85ab8847c63ecec89ad00689843bd31db557d83c3d56fa964a1b7930483e7
- Artifact: openspec/changes/highlight-ranges/proposal.md sha256:5366c32a513d431301696b86fd906d2fbad006ae538b8f6160fe65ec33ea58c4
- Words: "(none)"

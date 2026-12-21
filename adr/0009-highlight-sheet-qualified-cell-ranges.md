# 0009. Highlight sheet-qualified cell ranges in the viewer

- Status: Accepted
- Date: 2026-12-16

## Context

A host that searches a workbook or checks a set of cells wants the viewer to point at those
cells without changing their values or styles. LibreOffice draws search matches as a visible
highlight over the cells. The public `OpencellViewer` currently takes only a `file` prop and
draws the sheet, tabs and zoom controls; it has no host-supplied highlight input.

Cell references in a workbook are per sheet, and the viewer shows one tab at a time. A list
such as `A1:A2` without a sheet name would be ambiguous across tabs, so highlight references
must name their sheet. A host can still point at cells on several sheets in one list.
`OpencellViewer` is a published public component, so adding an input changes its public API
contract and needs this decision.

## Decision

We will add an optional `highlights?: string[]` prop to `OpencellViewer`. Each entry is a
sheet-qualified A1 reference: `Sheet1!A1` for one cell or `Sheet1!A1:B2` for a rectangular
range. A sheet name with spaces or special characters can be quoted and doubled quotes inside
it escaped (`'My Sheet'!A1:B2`). Sheet names match visible sheets case-insensitively; absolute
`$` markers are accepted. An entry with no sheet qualifier, a malformed reference, or a sheet
the workbook does not show is ignored. Ranges are clipped to the sheet's used bounds.

Every cell in every valid range is visibly highlighted on its own sheet, above the cell's
normal appearance but below the selection marker, without changing the value, style or
editability. The viewer focuses the first valid range in the list when the list's contents
change or when a new workbook finishes loading: it switches to that range's sheet, selects
the range's top-left cell, and scrolls the range into view. Supplying the same list contents
again does not move the focus. An empty or absent list clears highlights and does not move
the selection. Switching tabs shows the highlights that belong to the new sheet and does not
move the selection by itself.

The highlight is represented as range rectangles checked against drawn cells, never as a
materialized set of every cell in a range, so a large range does not allocate work in
proportion to its area.

## Consequences

- Hosts can point the viewer at search hits or ranges on any visible sheet while keeping the
  viewer's file prop unchanged.
- The public component gains one optional prop and its README usage documents the
  sheet-qualified syntax; existing usage without the prop is unchanged.
- The grid gains a highlight rectangle input and a one-shot focus request; the model, readers
  and save path do not change.
- Invalid entries fail silently as ignored references, which cannot crash a host application.

## Alternatives

- **Bare `A1:A2` ranges applied to the active sheet.** Simpler to type, but ambiguous when
  tabs exist and wrong after a tab switch; rejected by the product decision to require sheet
  qualification.
- **Allow a separate sheet prop for all ranges.** One sheet per list, more API surface and
  does not cover ranges on several sheets; sheet-qualified strings cover both.
- **Multi-cell selection instead of a visual highlight.** The grid has one selected cell for
  editing and the name bar; expanding selection would change editing and keyboard behavior
  beyond this request.
- **Write highlight colours into cell styles.** Would mix viewer state into the workbook
  appearance and could affect edits and the save path; a separate overlay keeps the model
  intact.

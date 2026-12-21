# Render worksheet formatting the way spreadsheet apps do (L1)

## Why

Comparing a real 26-tab CloudWatch workbook in opencell and LibreOffice shows
three visible differences on nearly every tab: the `Use for Creating Alarm`
column loses its conditional green, yellow and red fills; wrapped descriptions
are clipped because rows are too short; and Runbook hyperlinks are cut off on
one line and draw in a fixed light-blue colour instead of the cell's own link
colour. The viewer already promises to draw wrapped text by growing the row and
to draw conditional rules and links; these are fidelity defects plus one
missing conditional comparison: text equality and inequality.

## What Changes

- Apply conditional `cellIs` rules whose operand is a text value, comparing the
  cell's displayed text ignoring case for equality and inequality, with the
  rule's fill and font still applied.
- Measure wrapped text in the cell's own font family and size the row with the
  same line height the grid draws, so all wrapped lines remain visible and
  rows do not clip.
- Let a linked cell wrap when its style asks for wrapping, preserving line
  breaks and wrapping long URLs, and let the link take the cell's colour while
  keeping the underline.
- Existing explicit row heights, hidden rows and columns, fused panes, merged
  cells, formula cached values and safe link schemes are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `workbook-viewing`: a conditional value comparison covers text equality and
  inequality as well as numeric thresholds; the existing wrapped-row and linked
  cell requirements are restored to their promised behavior.

## Impact

- `src/xlsx/conditional.ts`, `src/model/conditional.ts`,
  `src/xlsx/read.ts`, `src/ui/Grid.tsx`, `src/model/style.ts` and their tests.
- `openspec/specs/workbook-viewing/spec.md` gains the extended conditional
  comparison requirement at archive; `CHANGELOG.md` gains an entry.
- No new dependency, no public prop or declaration change, and no reader data
  model change beyond the conditional rule value carrying text.

## Routing

0. **Does observable behavior change?** Yes: text conditional rules paint
   cells, wrapped rows draw all their lines without clipping, and wrapped
   links draw completely in their cell colour.
1. **Can it be undone easily?** Yes, in one commit, with no data loss and no
   published API change.
2. **Can a machine prove it correct?** Yes: reader tests for text cell-is
   rules, component tests for conditional text fill, wrapped row height and
   link wrapping/colour, plus the full suite.
3. **Does anything outside the change depend on it?** No public contract
   changes; the behavior contract is `openspec/specs/workbook-viewing/spec.md`.
   The change is L1.

## Approval

- Gate: L1 delta spec
- Approved by: Yauhen Pyl
- Approved at: 2026-12-16
- Artifact: openspec/changes/fix-dashboard-rendering/specs/workbook-viewing/spec.md sha256:7eb63c2d05a220c3f69fcee7eb76ef84718ff034a277dfee3431d06151959f89
- Artifact: openspec/changes/fix-dashboard-rendering/proposal.md sha256:497318402eb8da2a21f38cd764f60455dfa9d54bf3f9cc688729d8fd51e356bb
- Words: "(none)"

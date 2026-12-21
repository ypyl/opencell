# Threat model

## Assets

- Workbook contents and styling shown in the viewer.
- The host page's DOM and state.
- The published package contract and its declared props.

## Entry points and trust boundaries

- The host passes `highlights?: string[]` to `OpencellViewer`; the strings are host
  configuration, not workbook data, but are untrusted input for the parser.
- Resolved ranges cross into the grid as small rectangles; they only affect visual overlays,
  selection and scrolling, never cell values or saved bytes.
- Existing workbook file handling and network boundaries are unchanged.

## Threats

| # | Threat | Path | Likelihood | Impact | Mitigation |
|---|---|---|---|---|---|
| 1 | A malformed or huge reference causes regex backtracking, unbounded allocation or a crash | Host -> highlights strings -> parser -> grid | Low | Medium | Parse with simple anchored patterns and bounded numeric checks; reject invalid input; store rectangles and test containment per drawn cell instead of expanding every cell in a range; clip to sheet bounds. |
| 2 | A sheet name or range string injects markup or script into the DOM | Host -> highlights -> viewer | Low | High | Never render input as HTML; only parsed numeric coordinates and matched sheet names reach drawing attributes; React escapes text. |
| 3 | Highlighting obscures cell text or blocks pointer editing | Viewport -> overlay -> cell | Low | Medium | Draw the highlight as an inset tint below content and the selection marker, with no pointer interception; a test edits a highlighted cell. |
| 4 | A large number of range entries slows every drawn cell | Host -> highlights list -> grid | Low | Low | Keep parsing linear and containment checks in-memory; host code owns the list length. No untrusted end-user path exists in the package. |
| 5 | A highlight on a hidden or missing sheet crashes or selects a missing tab | Host -> highlights -> sheet resolver | Low | Medium | Match only visible sheets in the workbook; ignore unknown or hidden sheets; clamp ranges to sheet bounds. |

## Accepted risks

| Risk | Why accepted | Who accepted | Revisit when |
|---|---|---|---|
| A host can pass a very long range list and slow its own viewer | The list is application code, not end-user input, and the component has no network or storage boundary for it | Product decision | If highlights become user-generated or editable inside the viewer |

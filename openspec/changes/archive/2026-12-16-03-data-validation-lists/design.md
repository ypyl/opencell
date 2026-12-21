# Design

## Context

Modern `.xlsx` stores cell restrictions in `<dataValidations>` inside the sheet
part. A list rule has `type="list"`, an `sqref` range list (for example
`B2:B26`), an `allowBlank` flag, and a `<formula1>` holding an inline quoted
comma-separated list such as `"Pending,Reviewed,Validated,Approved"`. The
viewer already edits cells in memory through `handleEdit` and shows the
selected cell's value in its top bar.

## Goals / Non-Goals

**Goals:**

- Read inline list validations and expose the allowed values for any cell in
  their range.
- Show a list chooser when the selected cell has a list validation and apply a
  choice through the existing in-memory edit path.
- Respect `allowBlank` and keep list controls scoped to validated cells.

**Non-Goals:**

- Range-reference validation formulas, custom/whole-number/date/text-length
  validations, error/prompt messages, or legacy `.xls` validation records.
- Changing the grid's typing editor or adding public props.

## Decisions

- **Model validation as an optional sheet list.** Add
  `ListValidation = { ranges, values, allowBlank }` and
  `Sheet.validations?: ListValidation[]`; add a small
  `src/model/validation.ts` helper that finds the list for a cell. Missing
  validations leave existing sheet fixtures untouched.
- **Parse inline lists only.** `src/xlsx/validations.ts` reads
  `dataValidation` nodes with `type="list"`, parses `sqref` ranges (reusing the
  same A1 corner rules as conditional formatting), unquotes `formula1` and
  splits on commas, trimming each value; a non-inline formula yields no rule.
  Malformed or missing validation data is ignored rather than refusing the
  sheet.
- **Control in the viewer's top bar.** `ViewerBody` checks the selected cell
  against `sheet.validations` and renders a native `<select aria-label="Choose
  a value">` beside the value bar when a list exists. Options are a blank when
  `allowBlank` is true and the allowed values; the current value stays visible if
  it is not in the list. Choosing a value calls the existing `handleEdit` for
  the selected cell; a formula cell shows the existing notice instead and is
  not edited.

## Risks / Trade-offs

- **Inline list with commas in a value** cannot be represented unambiguously by
  the file's quoted comma syntax; values split on every comma, matching how the
  file states them.
- **Selecting a validation cell via keyboard or tab switch** works because the
  control derives from the viewer's selected cell state, not from grid-local
  state.
- **Range-reference lists** are ignored; the design keeps the change focused on
  the workbook's inline validation and leaves formula-based lists for a later
  change.

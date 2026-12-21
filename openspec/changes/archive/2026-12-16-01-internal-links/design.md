# Design

## Context

`readLinks` in `src/xlsx/links.ts` reads only hyperlink entries with a
relationship id and keeps safe external targets in `Cell.link`. A `<hyperlink>`
with only a `location` attribute is currently ignored, and an existing test
records that choice. The grid renders external links as anchors and ViewerBody
owns sheet tabs and selection; `Grid` already has a one-shot `focus` request
that selects and reveals a cell.

## Goals / Non-Goals

**Goals:**

- Resolve internal `location` targets (`Sheet1!A1`, `'My Sheet'!$B$2`) into a
  sheet name and A1 cell, with validation against the workbook's visible sheets
  and bounds.
- Follow an internal link by switching tabs, selecting the target and revealing
  it through the same focus path highlights and search use.
- Keep external link safety unchanged.

**Non-Goals:**

- Defined-name locations, ranges with more than the first cell, links on legacy
  `.xls` files, or following links from HTML exports.
- Changing the external link contract or adding a public host callback.

## Decisions

- **Model shape.** Add an optional `internalLink: { sheet, row, column }` to
  `Cell` alongside the existing external `link` string, rather than overloading
  `link` with a tagged string. `readLinks` returns resolved targets
  (`{kind:'external', url}` or `{kind:'internal', sheet, row, column}`) keyed by
  cell; `readXlsx` writes the field.
- **Location parser.** Split `location` at its last `!`; unquote the sheet name
  and unescape doubled single quotes; take the first cell of an optional range
  (`A1:B2`), strip `$` markers, decode column letters and row digits with
  bounds checks. A location without a sheet or with a non-A1 reference yields no
  internal link. External relationship ids still win over `location`.
- **Validation after all sheets load.** Once every sheet is parsed, resolve each
  internal link case-insensitively against visible sheets and validate the
  target lies within that sheet's `rowCount` and `columnCount`. Unknown, hidden
  or out-of-bounds targets drop `internalLink`, leaving the cell plain text and
  forcing no clickable element.
- **Follow behavior.** `Grid` takes an `onInternalLink` callback. It renders an
  internal target with the same anchor/text styles as an external link but no
  `target="_blank"`/`rel`, calling `preventDefault()` and the callback on click.
  `ViewerBody` finds the target tab, activates it, and sets a one-shot link
  focus request; a monotonically increasing sequence makes repeated clicks on
  the same link focus again. Grid's existing focus effect selects and reveals
  the target; `onFocused` clears the request. Link focus wins while pending,
  then search/host focus resumes.

## Risks / Trade-offs

- **Clicking a link to a hidden tab** — the reader already removes the link, so
  no clickable anchor is drawn and no navigation occurs.
- **Internal links in merged or missing cells** — links are attached only to
  cells present in `cells`; an empty linked cell remains empty and unclickable,
  consistent with external links.
- **Legacy `.xls` internal hyperlinks** remain unsupported, as recorded in the
  original hyperlink ADR/change; the viewer's existing external `HLINK`
  limitation is unchanged.

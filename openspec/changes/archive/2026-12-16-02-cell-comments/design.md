# Design

## Context

Modern `.xlsx` stores comments in `xl/comments*.xml`: the sheet's relationship
file points at it with a `comments` relationship. A comment has a `ref` cell
and an `authorId` into the root `<authors>` list, and its text is in `<text>`
(possibly split across runs). The grid already draws arbitrary cell overlays
and has cell keys `row:column`; `Sheet` is the per-sheet model.

## Goals / Non-Goals

**Goals:**

- Read comment text and author for each commented cell in the modern format.
- Draw a note indicator on the cell without altering its value, fill, border
  or wrap behavior, and expose the note text/author through hover/focus.
- Keep comments optional and tolerant: a missing or unreadable comments part
  never refuses the sheet.

**Non-Goals:**

- Creating, editing or deleting comments; legacy `.xls` notes; HTML exports;
  and threaded Excel comments (`threadedComments`).
- Showing all comments in a side panel or printing comments.

## Decisions

- **Comments are sheet-local optional data.** Add
  `comments?: Map<string, CellComment>` to `Sheet` where
  `CellComment = { text: string; author: string | null }`; absent means no
  comments. Do not make it required so existing hand-built sheet fixtures stay
  valid.
- **A small `src/xlsx/comments.ts` reader.** Resolve the sheet's
  `_rels/sheetN.xml.rels`, select the relationship whose Type ends in
  `/comments`, resolve the target relative to the sheet part (rejecting paths
  that leave the package), parse authors and `commentList/comment` nodes, join
  all descendant `<t>` text, and map the referenced cell via the existing A1
  address parser. Any missing or malformed part returns an empty map; comments
  are metadata, not cell data.
- **Indicator in Grid.** When `sheet.comments?.get(cellId)` exists, render a
  small red corner triangle inside the cell with `title` and `aria-label`
  containing the comment text and author; it is focusable and ignores mouse
  selection when clicked. The cell's own content and `cellStyle` remain
  untouched.
- **Hover/focus feedback through the native title plus accessible label.**
  The marker's `title` shows the text/author in the browser on hover, and its
  `aria-label` gives the same content to keyboard/screen-reader focus. This
  avoids a portal-positioned popup over virtualized cells and keeps the
  change small.

## Risks / Trade-offs

- **Long comments in a native title** are shown by the browser tooltip; the
  text and author remain complete in the title/aria-label.
- **Comment containing rich runs** loses per-run formatting (comments are
  plain text), which is acceptable for note content.
- **Comment parts with unsupported structure** are ignored without harming
  the sheet, consistent with other optional appearance parts.

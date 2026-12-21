# Tasks

Each task names how completion is verified. Every scenario in the delta spec is paired with
the test that carries its title.

- [x] 1.1 Add the pure highlight parser/resolver with sheet matching, bounds clipping and
  safe malformed-input handling. Verified by: `src/ui/highlights.test.ts`.
- [x] 1.2 Add `highlights?: string[]` to `OpencellViewerProps`, thread it through the viewer
  frame/body, and carry highlight rectangles into `Grid` with a visible
  `data-highlighted` marker that leaves editing intact. Verified by:
  - `highlights the cells of a sheet-qualified range`
  - `highlights ranges on different sheets on their own sheets`
  - `accepts a quoted sheet name with a space`
  - `ignores a range that names no sheet`
  - `ignores a range that names a sheet the workbook does not show`
  - `clears the highlights when the range list is empty`
  - `keeps a highlighted cell editable`
  - `shows highlights only on their own sheet when the user switches tabs`
- [x] 1.3 Add one-shot first-range focus: sheet switch, top-left selection, scroll into
  view, content-key comparison and no selection move on clear. Verified by:
  - `switches to the first range's sheet and selects its top-left cell`
  - `scrolls the first highlighted range into view`
  - `focuses the first range again only when the range list changes`
  - `does not move the selection when the range list is cleared`
- [x] 1.4 Update `README.md` with the prop example and syntax, and add one `CHANGELOG.md`
  entry under `## Unreleased`. Verified by: reading the documented example against the
  generated declarations and package entry.
- [x] 1.5 Run `bash scripts/verify.sh`, verify the generated declarations and `npm pack
  --dry-run`, run `review-change` and archive the change. Verified by: the record in the
  archive commit.

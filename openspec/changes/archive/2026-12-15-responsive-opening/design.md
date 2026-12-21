# Design

## Diagnosis

`a very large workbook` inflates `xl/worksheets/sheet1.xml` to 137 MB (4,006,074 cells, 44,094 shared
strings). `readXlsx` currently parses that whole part with `DOMParser` and walks every row and
cell in one synchronous task. In the browser a 50 ms heartbeat stopped for 53 seconds during the
read; under the test runner the same read exhausted the heap.

A Web Worker is not the first fix here. Workers have no `DOMParser`, so every XML part the reader
touches would need a replacement or a worker-side parser, and returning a `Map` of four million
`Cell` objects through `postMessage` would structured-clone gigabytes on the receiving main thread.
The smaller change is to stop building a DOM for sheet rows and let the existing in-page reader
cooperate with the event loop.

## Sheet XML scanner

Add `src/xlsx/sheet-data.ts`. Before parsing a worksheet, split the XML text at `<sheetData>`:

- Build a tiny metadata document from the text before `<sheetData>` and after `</sheetData>`,
  with an empty `<sheetData/>` placeholder, and parse it with the existing `parseXml`. Columns,
  merges, frozen panes, sheet views, tabs, protection, dimensions and conditional formatting stay
  on the existing DOM path.
- Reject `<!DOCTYPE` on the full worksheet text before splitting, keeping the existing external
  entity refusal.
- Walk the `sheetData` range directly with an index-based scanner that yields rows and raw cells:
  row attributes, cell reference, type and style attributes, formula presence, `<v>` text, and
  `<is>` inline strings. XML entities are decoded, and inline rich-text runs are parsed to the
  same `{ text, runs }` shape as shared strings. Self-closing and whitespace-only cells match the
  current DOM behaviour.
- Extract row/cell decoding from the DOM loop so the same decode, style, paint, limit and row
  growth rules run for scanned cells. Keep the model and the public `readWorkbook` result
  unchanged.

If a worksheet has no `<sheetData>` tag at all, fall back to the existing full DOM parse for that
sheet so malformed or unusual files keep their old behaviour. The scanner bounds every scan by
the end offset, refuses an unclosed row/cell/string and keeps the existing row, column and cell
limits.

## Cooperation and cancellation

The scanner calls synchronous row/cell handlers and yields with a zero-delay timer whenever its
24 ms work budget runs out, including on empty rows. `scheduler.yield()` was tried and rejected:
Chrome returned to the same work without letting timer callbacks run. Check `AbortSignal` before
each yield and after the scan and throw an abort error; `App` aborts the previous read when a
newer file is chosen and ignores a stale result.

Decompression and decoding get the same treatment: `inflateRaw` feeds compressed input in
64 KB pieces, yields when its own 24 ms budget runs out, and yields while draining output, and a
large decoded sheet yields once before parsing shared strings. `readLinks` now reads
`<hyperlink>` entries from the small metadata document instead of re-reading and re-parsing the
whole sheet XML after the rows are loaded; that second full parse was the remaining memory blow-up
on a huge sheet.

The sheet-data scanner holds only the decoded XML string plus the sheet's cells; the DOM for the
sheet shell is tiny, so memory drops well below the current DOM path and the main thread gets a
turn between chunks. The reader still runs on the page, so no worker-compatible XML parser or
model transfer is needed.

## App state

`App` gains an `opening` filename state. While non-null, the main area shows an opening message
with the chosen filename and `aria-live`; the old workbook is not drawn. The open handler creates
an `AbortController`, aborts any previous one, waits for the file bytes, reads with the signal,
and only applies results when the request is still current. An abort from replacement is ignored;
real read errors still show the existing alert. The Open workbook control remains available so
the user can replace a slow read; Save stays disabled while no sheet is open.

## Tests

- `src/xlsx/sheet-data.test.ts` covers scanned rows/cells: references, shared and inline strings,
  rich inline runs, XML entities, self-closing cells, formula flag, styled empty cells, row
  attributes and malformed/unclosed markup.
- `src/xlsx/read.test.ts` adds a large wrapped sheet timed with `measureText`: a scheduled task
  must run before the read settles, proving the reader yields.
- `src/App.test.tsx` proves the opening state appears while a large workbook is read and that a
  newer choice wins while the first is still opening.
- `src/xlsx/corpus.test.ts` keeps the existing corpus checks; browser check on `a very large workbook`
  records the heartbeat during the read and the sheet that appears.

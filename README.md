# opencell

A spreadsheet component for React apps that opens Excel files by reading them
itself. No parsing library, no commercial SDK, no per-developer licence.

## Try the demo

Open [https://ypyl.github.io/opencell/](https://ypyl.github.io/opencell/) and
choose an `.xlsx` or `.xls` workbook. The file is opened in the tab and never
uploaded.

## Use it in an app

```bash
npm install opencell
```

```tsx
import { useState } from 'react'
import { OpencellViewer } from 'opencell'
import 'opencell/styles.css'

export function WorkbookScreen() {
  const [file, setFile] = useState<File | null>(null)

  return (
    <>
      <input
        type="file"
        accept=".xlsx,.xls"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <div style={{ height: 600 }}>
        <OpencellViewer file={file} />
      </div>
    </>
  )
}
```

`OpencellViewer` fills its container, so give the container a height. It reads
the supplied file itself and draws the grid, sheet tabs, zoom controls, the
selected-cell bar and the viewer's notices. It keeps edits in memory and draws
no open or save controls; choosing a file and saving a workbook belong to the
host application. The package exports no save operation.

The viewer uses a host's `MantineProvider` and theme when one is present, and
provides a default theme when the host has none.

Pass sheet-qualified ranges to highlight cells and focus the first range:

```tsx
<OpencellViewer file={file} highlights={['Sheet1!A1:A2', "'My Sheet'!B3:B6"]} />
```

Each entry names a visible sheet and either one cell (`Sheet1!A1`) or a range
(`Sheet1!A1:B2`); quote a sheet name with spaces. Entries without a sheet,
malformed references, and unknown or hidden sheets are ignored. The first valid
range selects its sheet and top-left cell and scrolls it into view; switching
tabs shows only that sheet's highlights. Values, styles and editing are not
changed.

## What it does

- Opens `.xlsx` (Excel 2007 and later), legacy `.xls` (Excel 97 to 2003), and
  Excel HTML table exports saved with a spreadsheet extension.
- Draws the sheet the way Excel does: column widths, row heights, merged cells,
  freeze panes, cell styles and number formats.
- Shows the value Excel stored next to a formula. It does not recalculate.
- Lets a user edit a cell.
- Finds text with its search bar: matching cells are highlighted as the user
  types, with a match count and next/previous stepping across sheets.

## What it is not

- Not a formula engine. There is no calculation, so an edit does not move a total.
- Not collaborative.
- Not a chart or pivot-table authoring tool.
- Not a save API in the published component. The viewer keeps edits in memory
  and exports no save operation. The demo app adds Save a copy as an example for
  a host; its writer stays internal because a wrong write destroys formatting
  silently. See [ADR 0002](adr/0002-write-a-copy-never-the-original.md) and
  [ADR 0008](adr/0008-publish-opencell-as-an-embeddable-viewer-package.md).
- Not a server. A file is opened in the tab and never uploaded.

## Status

A workbook opens in any supported format. `.xlsx` and the legacy `.xls` both arrive with
their values, the appearance the file gives them, number formats, merged ranges,
column widths, row heights and frozen panes. Which reader runs is decided by the
first bytes of the file, never by its name.

Cells keep the weight, italic, underline, colour, background fill, borders and
alignment the file gives them, numbers show in the file's own format, so a date is
a date and a total has its currency, and wrapped text wraps with a row tall enough
to hold it. Text, numbers, booleans and errors sit at their own row and column, a
formula shows the value the file stored, and the visible sheets are listed and can
be switched. Nothing is uploaded: the file is read in the tab.

An Excel HTML table export saved with a spreadsheet extension opens as a styled
sheet: it keeps the worksheet name the export records, its cell text and links,
fills, fonts, alignment, wrapping, merged spans, row heights, column widths,
hidden rows and gridline visibility, while scripts and VML drawings are ignored.
Plain text and HTML without a table are refused with a message that says what the
file appears to be, and a password-protected workbook is refused as encrypted
rather than as damaged.

Clicking a cell selects it. Typing replaces its value, Enter or Tab commits the
change and moves on, and Escape cancels it. An edit lives in memory. In the demo
app, Save a copy writes a new file, never the one you opened, and every part of
the workbook it does not model travels through untouched. A cell whose value
comes from a formula is read only, because there is nothing here to recalculate
it.

## Run it

```bash
npm install
npm run dev
```

`npm run build` builds the npm package into `dist/` and `npm run build:demo`
builds the demo app into `dist-demo/`. `npm run lint` and `npm test` are the
other two commands.

## Where to start

- [ADR 0001](adr/0001-own-the-file-readers.md) says why the readers are ours and
  what it costs.
- [`src/formats/README.md`](src/formats/README.md) says how a reader plugs in.
- `openspec/specs/` holds the behavior that exists.
- `AGENTS.md` is how the work is done here.

## License

MIT. See [LICENSE](LICENSE).

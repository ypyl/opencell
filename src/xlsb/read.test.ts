import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { cellKey } from '../model/types'
import {
  buildStyles,
  buildXlsbWorkbook,
  bytes,
  cellBool,
  cellError,
  cellFmlaNum,
  cellRString,
  cellReal,
  cellShared,
  cellText,
  buildComments,
  colRecord,
  f64,
  hyperlinkRecord,
  record,
  rowRecord,
  sheetRels,
  u16,
  u32,
  wsPropRecord,
} from '../test/xlsb-builder'
import { buildZip } from '../test/zip-builder'

const BEGIN_SHEET_DATA = record(0x0091)
const END_SHEET_DATA = record(0x0092)

const paneRecord = (rows: number, columns: number): Uint8Array =>
  record(0x0097, [
    ...f64(rows),
    ...f64(columns),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    0x01,
  ])

const sheetView = (gridlines = true, zoom = 100): Uint8Array[] => [
  record(0x0085),
  record(0x0089, [
    ...u16(gridlines ? 0x03dc : 0x03d8),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    0,
    0,
    ...u16(0),
    ...u16(zoom),
    ...u16(0),
    ...u16(0),
    ...u16(0),
    ...u32(0),
  ]),
  record(0x008a),
  record(0x0086),
]

describe('reading a binary workbook', () => {
  it('shows cells and formula results of a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      sharedStrings: ['shared text'],
      sheets: [
        {
          name: 'Values',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellText(1, 'text'),
            cellReal(2, 42.5),
            cellBool(3, true),
            cellError(4, 0x07),
            cellFmlaNum(5, 123),
            rowRecord(2),
            cellShared(1, 0),
            END_SHEET_DATA,
          ],
        },
      ],
    })

    const workbook = await readWorkbook(bytes)
    const cells = workbook.sheets[0].cells

    expect(cells.get(cellKey(1, 1))).toMatchObject({ type: 'text', value: 'text', display: 'text' })
    expect(cells.get(cellKey(1, 2))).toMatchObject({ type: 'number', value: 42.5 })
    expect(cells.get(cellKey(1, 3))).toMatchObject({ type: 'boolean', value: true, display: 'TRUE' })
    expect(cells.get(cellKey(1, 4))).toMatchObject({ type: 'error', value: '#DIV/0!', display: '#DIV/0!' })
    expect(cells.get(cellKey(1, 5))).toMatchObject({ type: 'number', value: 123, formula: true })
    expect(cells.get(cellKey(2, 1))).toMatchObject({ type: 'text', value: 'shared text' })
  })

  it('shows styles and number formats of a binary workbook', async () => {
    const styles = buildStyles({
      formats: [{ id: 164, code: 'yyyy-mm-dd' }],
      fonts: [
        { name: 'Calibri', size: 11 },
        { name: 'Arial', size: 14, bold: true, color: [200, 0, 0] },
      ],
      fills: [{ pattern: 0 }, { pattern: 1, color: [255, 255, 0] }],
      borders: [
        {},
        {
          top: { style: 1, color: [0, 0, 255] },
          bottom: { style: 2, color: [0, 0, 0] },
        },
      ],
      cellXfs: [
        {},
        { numFmtId: 164, fontId: 1, fillId: 1, borderId: 1, align: 'center', valign: 'middle', wrap: true },
        { numFmtId: 10, fontId: 0, fillId: 0, borderId: 0 },
      ],
    })
    const bytes = buildXlsbWorkbook({
      styles,
      sheets: [
        {
          name: 'Styled',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellReal(1, 45658, 1),
            cellReal(2, 0.25, 2),
            END_SHEET_DATA,
          ],
        },
      ],
    })

    const workbook = await readWorkbook(bytes)
    const sheet = workbook.sheets[0]
    const date = sheet.cells.get(cellKey(1, 1))!
    const style = workbook.styles[date.style]!
    const percent = sheet.cells.get(cellKey(1, 2))!

    expect(style).toMatchObject({
      bold: true,
      size: 14,
      color: 'rgb(200, 0, 0)',
      fill: 'rgb(255, 255, 0)',
      align: 'center',
      valign: 'middle',
      wrap: true,
      numFmt: 'yyyy-mm-dd',
    })
    expect(style.border.top).toMatchObject({ color: 'rgb(0, 0, 255)', width: 1 })
    expect(style.border.bottom).toMatchObject({ color: 'rgb(0, 0, 0)', width: 2 })
    expect(date.value).toBe(45658)
    expect(date.display).toBe('2025-01-01')
    expect(percent.display).toBe('25.00%')
  })

  it('draws a patterned cell in a binary workbook', async () => {
    const styles = buildStyles({
      fills: [
        { pattern: 0 },
        { pattern: 9, color: [255, 0, 0], background: [0, 0, 255] },
      ],
      cellXfs: [{}, { fillId: 1 }],
    })
    const bytes = buildXlsbWorkbook({
      styles,
      sheets: [
        {
          name: 'Patterned',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellReal(1, 7, 1), END_SHEET_DATA],
        },
      ],
    })
    const workbook = await readWorkbook(bytes)
    const cell = workbook.sheets[0].cells.get(cellKey(1, 1))!
    const style = workbook.styles[cell.style]!

    expect(cell.display).toBe('7')
    expect(style.fill).toBe('rgb(0, 0, 255)')
    expect(style.fillPattern).toEqual({
      kind: 'darkGrid',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 0, 255)',
    })
  })

  it('maps every binary pattern code to its named pattern', async () => {
    const kinds = [
      'mediumGray',
      'darkGray',
      'lightGray',
      'darkHorizontal',
      'darkVertical',
      'darkDown',
      'darkUp',
      'darkGrid',
      'darkTrellis',
      'lightHorizontal',
      'lightVertical',
      'lightDown',
      'lightUp',
      'lightGrid',
      'lightTrellis',
      'gray125',
      'gray0625',
    ]
    const styles = buildStyles({
      fills: [
        { pattern: 0 },
        ...kinds.map((_, index) => ({
          pattern: index + 2,
          color: [1, 2, 3] as [number, number, number],
          background: [4, 5, 6] as [number, number, number],
        })),
      ],
      cellXfs: [{}, ...kinds.map((_, index) => ({ fillId: index + 1 }))],
    })
    const bytes = buildXlsbWorkbook({
      styles,
      sheets: [
        {
          name: 'Patterns',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellReal(1, 1), END_SHEET_DATA],
        },
      ],
    })
    const workbook = await readWorkbook(bytes)

    expect(workbook.styles.slice(1).map((style) => style.fillPattern?.kind)).toEqual(kinds)
  })

  it('keeps a binary or legacy cell readable with a missing or unknown pattern colour', async () => {
    const styles = buildStyles({
      fills: [
        { pattern: 0 },
        { pattern: 5, color: [255, 0, 0] },
        { pattern: 9, background: [0, 0, 255] },
        { pattern: 99, color: [0, 255, 0] },
      ],
      cellXfs: [{}, { fillId: 1 }, { fillId: 2 }, { fillId: 3 }],
    })
    const bytes = buildXlsbWorkbook({
      styles,
      sheets: [
        {
          name: 'Fallback',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellReal(1, 7, 1),
            cellReal(2, 8, 2),
            cellReal(3, 9, 3),
            END_SHEET_DATA,
          ],
        },
      ],
    })
    const workbook = await readWorkbook(bytes)
    const cells = workbook.sheets[0].cells
    const missingBackground = workbook.styles[cells.get(cellKey(1, 1))!.style]!
    const missingForeground = workbook.styles[cells.get(cellKey(1, 2))!.style]!
    const unknown = workbook.styles[cells.get(cellKey(1, 3))!.style]!

    expect(cells.get(cellKey(1, 1))?.display).toBe('7')
    expect(missingBackground.fill).toBeNull()
    expect(missingBackground.fillPattern).toEqual({
      kind: 'darkHorizontal',
      foreground: 'rgb(255, 0, 0)',
      background: null,
    })
    expect(missingForeground.fill).toBe('rgb(0, 0, 255)')
    expect(missingForeground.fillPattern).toEqual({
      kind: 'darkGrid',
      foreground: 'rgb(192, 192, 192)',
      background: 'rgb(0, 0, 255)',
    })
    expect(cells.get(cellKey(1, 3))?.display).toBe('9')
    expect(unknown.fillPattern).toBeUndefined()
    expect(unknown.fill).toBe('rgb(0, 255, 0)')
  })

  it('shows column widths, row heights and hidden lines of a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Sized',
          records: [
            record(0x0186),
            colRecord(1, 1, { width: 20 }),
            colRecord(3, 3, { hidden: true, width: 5 }),
            record(0x0187),
            BEGIN_SHEET_DATA,
            rowRecord(1, { height: 36 }),
            cellReal(1, 1),
            cellReal(3, 3),
            rowRecord(2, { hidden: true }),
            cellReal(1, 2),
            rowRecord(3, { height: 48 }),
            cellReal(1, 3),
            END_SHEET_DATA,
          ],
        },
      ],
    })

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.columnWidths[1]).toBe(145)
    expect(sheet.columnWidths[2]).toBe(64)
    expect(sheet.rowHeights[1]).toBe(36)
    expect(sheet.rowHeights[3]).toBe(48)
    expect(sheet.hiddenRows).toEqual([2])
    expect(sheet.hiddenColumns).toEqual([3])
  })

  it('shows merged ranges and frozen panes of a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Merged',
          records: [
            ...sheetView(),
            paneRecord(1, 2),
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellText(1, 'merged'),
            END_SHEET_DATA,
            record(0x00b1, u32(1)),
            record(0x00b0, [...u32(0), ...u32(1), ...u32(0), ...u32(1)]),
            record(0x00b2),
          ],
        },
      ],
    })

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.merges).toEqual([{ r1: 1, c1: 1, r2: 2, c2: 2 }])
    expect(sheet.frozen).toEqual({ rows: 1, columns: 2 })
    expect(sheet.cells.get(cellKey(1, 1))?.display).toBe('merged')
  })

  it('lists visible sheets and opens the active sheet of a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      activeTab: 2,
      sheets: [
        { name: 'First', records: [BEGIN_SHEET_DATA, rowRecord(1), cellText(1, 'one'), END_SHEET_DATA] },
        {
          name: 'Hidden',
          hidden: true,
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellText(1, 'hidden'), END_SHEET_DATA],
        },
        { name: 'Second', records: [BEGIN_SHEET_DATA, rowRecord(1), cellText(1, 'two'), END_SHEET_DATA] },
      ],
    })

    const workbook = await readWorkbook(bytes)

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['First', 'Hidden', 'Second'])
    expect(workbook.sheets.map((sheet) => sheet.hidden)).toEqual([false, true, false])
    expect(workbook.activeSheet).toBe(2)
    expect(workbook.sheets[2]!.cells.get(cellKey(1, 1))?.display).toBe('two')
  })

  it('draws a linked cell and follows an internal link in a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Links',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellText(1, 'ticket'),
            cellText(2, 'go'),
            END_SHEET_DATA,
            hyperlinkRecord(1, 1, 'rIdWeb'),
            hyperlinkRecord(1, 2, '', 'Second!C3'),
          ],
        },
        {
          name: 'Second',
          records: [BEGIN_SHEET_DATA, rowRecord(3), cellText(3, 'landing'), END_SHEET_DATA],
        },
      ],
      parts: {
        'xl/worksheets/_rels/sheet1.bin.rels': sheetRels([
          {
            id: 'rIdWeb',
            type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
            target: 'https://example.com/ticket/1',
          },
        ]),
      },
    })

    const cells = (await readWorkbook(bytes)).sheets[0].cells

    expect(cells.get(cellKey(1, 1))?.link).toBe('https://example.com/ticket/1')
    expect(cells.get(cellKey(1, 2))?.internalLink).toEqual({
      sheet: 'Second',
      row: 3,
      column: 3,
    })
  })

  it('refuses an unsafe link scheme in a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Links',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellText(1, 'click me'),
            END_SHEET_DATA,
            hyperlinkRecord(1, 1, 'rIdUnsafe'),
          ],
        },
      ],
      parts: {
        'xl/worksheets/_rels/sheet1.bin.rels': sheetRels([
          { id: 'rIdUnsafe', type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', target: 'javascript:alert(1)' },
        ]),
      },
    })

    const cell = (await readWorkbook(bytes)).sheets[0].cells.get(cellKey(1, 1))!

    expect(cell.link).toBeUndefined()
    expect(cell.display).toBe('click me')
  })

  it('shows a cell note with its author in a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Notes',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellText(1, 'noted'), END_SHEET_DATA],
        },
      ],
      parts: {
        'xl/worksheets/_rels/sheet1.bin.rels': sheetRels([
          {
            id: 'rIdComments',
            type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments',
            target: '../comments1.bin',
          },
        ]),
        'xl/comments1.bin': buildComments(['Ada'], [
          { row: 1, column: 1, author: 0, text: 'Check this cell' },
        ]),
      },
    })

    const comments = (await readWorkbook(bytes)).sheets[0].comments

    expect(comments?.get(cellKey(1, 1))).toEqual({ text: 'Check this cell', author: 'Ada' })
  })

  it('lists the auto-filter range a binary workbook carries', async () => {
    const bytes = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Filtered',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellText(1, 'Name'),
            END_SHEET_DATA,
            record(0x00a1, [...u32(0), ...u32(2), ...u32(0), ...u32(1)]),
          ],
        },
      ],
    })

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.autoFilters).toEqual([{ r1: 1, c1: 1, r2: 3, c2: 2 }])
  })

  it('shows the runs of a rich shared string in a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      styles: buildStyles({
        fonts: [
          { name: 'Calibri', size: 11 },
          { name: 'Arial', size: 14, bold: true, color: [200, 0, 0] },
        ],
      }),
      sharedStrings: [
        {
          text: 'Bold plain',
          runs: [
            { ich: 0, ifnt: 1 },
            { ich: 5, ifnt: 0 },
          ],
        },
      ],
      sheets: [
        {
          name: 'Runs',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellShared(1, 0), END_SHEET_DATA],
        },
      ],
    })

    const cell = (await readWorkbook(bytes)).sheets[0].cells.get(cellKey(1, 1))!

    expect(cell).toMatchObject({ type: 'text', value: 'Bold plain', display: 'Bold plain' })
    expect(cell.runs).toEqual([
      {
        text: 'Bold ',
        bold: true,
        italic: false,
        underline: false,
        strike: false,
        size: 14,
        color: 'rgb(200, 0, 0)',
      },
      {
        text: 'plain',
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        size: 11,
        color: 'rgb(0, 0, 0)',
      },
    ])
  })

  it('keeps an unformatted binary shared string plain', async () => {
    const bytes = buildXlsbWorkbook({
      sharedStrings: ['plain text'],
      sheets: [
        {
          name: 'Plain',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellShared(1, 0), END_SHEET_DATA],
        },
      ],
    })

    const cell = (await readWorkbook(bytes)).sheets[0].cells.get(cellKey(1, 1))!

    expect(cell).toMatchObject({ type: 'text', value: 'plain text', display: 'plain text' })
    expect(cell.runs).toBeUndefined()
  })

  it('shows the runs of a rich-string cell in a binary workbook', async () => {
    const bytes = buildXlsbWorkbook({
      styles: buildStyles({
        fonts: [{ name: 'Calibri', size: 11 }, { name: 'Arial', size: 14, bold: true }],
      }),
      sheets: [
        {
          name: 'Cell runs',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellRString(1, 'Rich cell', 0, [
              { ich: 0, ifnt: 1 },
              { ich: 5, ifnt: 0 },
            ]),
            END_SHEET_DATA,
          ],
        },
      ],
    })

    const cell = (await readWorkbook(bytes)).sheets[0].cells.get(cellKey(1, 1))!

    expect(cell).toMatchObject({ value: 'Rich cell', display: 'Rich cell' })
    expect(cell.runs?.map((run) => ({ text: run.text, bold: run.bold }))).toEqual([
      { text: 'Rich ', bold: true },
      { text: 'cell', bold: false },
    ])
  })

  it('keeps binary shared string text when its run offsets are malformed', async () => {
    const bytes = buildXlsbWorkbook({
      sharedStrings: [
        {
          text: 'Plain fallback',
          runs: [
            { ich: 5, ifnt: 0 },
            { ich: 1, ifnt: 0 },
          ],
        },
      ],
      sheets: [
        {
          name: 'Malformed runs',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellShared(1, 0), END_SHEET_DATA],
        },
      ],
    })

    const cell = (await readWorkbook(bytes)).sheets[0].cells.get(cellKey(1, 1))!

    expect(cell).toMatchObject({ value: 'Plain fallback', display: 'Plain fallback' })
    expect(cell.runs).toBeUndefined()
  })

  it('shows the tab colour of a binary workbook', async () => {
    const coloured = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Coloured',
          records: [BEGIN_SHEET_DATA, rowRecord(1), cellText(1, 'x'), END_SHEET_DATA, wsPropRecord([18, 52, 86])],
        },
      ],
    })

    expect((await readWorkbook(coloured)).sheets[0].tabColor).toBe('rgb(18, 52, 86)')

    const themed = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Themed',
          records: [BEGIN_SHEET_DATA, END_SHEET_DATA, wsPropRecord({ theme: 4 })],
        },
      ],
    })

    expect((await readWorkbook(themed)).sheets[0].tabColor).toBe('rgb(68, 114, 196)')
  })

  it('leaves an uncoloured binary sheet tab plain', async () => {
    const automatic = buildXlsbWorkbook({
      sheets: [
        {
          name: 'Automatic',
          records: [BEGIN_SHEET_DATA, END_SHEET_DATA, wsPropRecord(null)],
        },
      ],
    })
    const absent = buildXlsbWorkbook({
      sheets: [{ name: 'Absent', records: [BEGIN_SHEET_DATA, END_SHEET_DATA] }],
    })

    expect((await readWorkbook(automatic)).sheets[0].tabColor).toBeNull()
    expect((await readWorkbook(absent)).sheets[0].tabColor).toBeNull()
  })

  it('refuses an unreadable binary workbook with a message', async () => {
    const bytes = buildZip([
      { name: 'xl/workbook.bin', data: bytesOf([0x83, 0x05, 0x00]) },
    ])

    await expect(readWorkbook(bytes)).rejects.toThrow(/not a workbook/)
  })

  it('opens a binary workbook with an unreadable style part in default appearance', async () => {
    const bytes = buildXlsbWorkbook({
      styles: bytesOf([0xff]),
      sheets: [
        {
          name: 'Plain',
          records: [
            BEGIN_SHEET_DATA,
            rowRecord(1),
            cellText(1, 'still visible', 4),
            END_SHEET_DATA,
          ],
        },
      ],
    })

    const workbook = await readWorkbook(bytes)

    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('still visible')
    expect(workbook.styles[0]).toMatchObject({ bold: false, size: 11 })
  })
})

function bytesOf(values: number[]): Uint8Array {
  return bytes(values)
}

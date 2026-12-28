import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { readXlsx } from '../xlsx/read'
import { buildWorkbook } from '../test/workbook-builder'
import { Grid } from './Grid'

const sheetOf = (values: [number, number, string][]): Sheet => ({
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 10,
  columnCount: 6,
  columnWidths: new Array<number>(7).fill(96),
  rowHeights: new Array<number>(11).fill(24),
  merges: [],
  frozen: { rows: 0, columns: 0 },
  hiddenRows: [],
  hiddenColumns: [],
  images: [],
  conditional: [],
  charts: [],
  shapes: [],
  skippedShapes: 0,
  painted: new Map(),
  tables: [],
  tabColor: null,
  protected: false,
  gridlines: true,
  zoom: 1,
  cells: new Map(
    values.map(([row, column, display]) => [
      cellKey(row, column),
      { type: 'text' as const, value: display, display, style: 0 },
    ]),
  ),
})

const span = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"] span`,
  ) as HTMLElement | null

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null

describe('a cell whose value carries a line break', () => {
  it('wraps text at a stored line break and grows the row', () => {
    render(
      <Grid
        sheet={sheetOf([
          [1, 1, 'Nancy\nCoverdale'],
          [2, 1, 'Reuben A. Coverdale'],
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(span(1, 1)?.style.whiteSpace).toBe('pre')
    expect(cell(1, 1)?.getAttribute('data-spill')).toBe('true')
    expect(span(2, 1)?.style.whiteSpace).toBe('nowrap')
    expect(cell(2, 1)?.getAttribute('data-spill')).toBe('true')
  })

  it('spills an unwrapped cell with a stored line break over the empty cells beside it', () => {
    render(
      <Grid
        sheet={sheetOf([[1, 1, '\n3. Enable use of the Claude for Sheets extension on this document:']])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    expect(cell(1, 1)?.getAttribute('data-spill')).toBe('true')
    expect(span(1, 1)?.style.whiteSpace).toBe('pre')
  })

  it('draws the break across lines when wrapping is on', () => {
    render(
      <Grid
        sheet={sheetOf([[1, 1, 'Nancy\nCoverdale']])}
        styles={[{ ...DEFAULT_STYLE, wrap: true }]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(span(1, 1)?.style.whiteSpace).toBe('pre-wrap')
    expect(cell(1, 1)?.style.lineHeight).toBe('15px')
    expect(cell(1, 1)?.getAttribute('data-spill')).toBeNull()
  })

  it('keeps the first lines visible when wrapped text overflows a short row', () => {
    render(
      <Grid
        sheet={sheetOf([[1, 1, 'Nancy\nCoverdale']])}
        styles={[{ ...DEFAULT_STYLE, wrap: true }]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(cell(1, 1)?.style.alignItems).toBe('flex-end')
    expect(span(1, 1)?.style.maxHeight).toBe('100%')
    expect(span(1, 1)?.style.overflow).toBe('hidden')
  })

  it('grows the row for a line break even when the cell does not wrap', async () => {
    const stylesXml =
      '<?xml version="1.0"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="1"><font><sz val="11"/></font></fonts>' +
      '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
      '<borders count="1"><border/></borders>' +
      '<cellXfs count="2">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment wrapText="1"/></xf>' +
      '</cellXfs>' +
      '</styleSheet>'

    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            rows:
              '<row r="1"><c r="A1" t="inlineStr"><is><t>Nancy\nCoverdale</t></is></c></row>' +
              '<row r="2"><c r="A2" s="1" t="inlineStr"><is><t>Nancy\nCoverdale</t></is></c></row>' +
              '<row r="3" ht="12" customHeight="1"><c r="A3" t="inlineStr"><is><t>Plain</t></is></c></row>',
          },
        ],
        { parts: { 'xl/styles.xml': stylesXml } },
      ),
    )

    const sheet = workbook.sheets[0]

    expect(sheet.cells.get(cellKey(1, 1))?.display).toContain('\n')
    expect(sheet.rowHeights[1]).toBeGreaterThan(sheet.rowHeights[3])
    expect(sheet.cells.get(cellKey(2, 1))?.display).toContain('\n')
    expect(sheet.rowHeights[2]).toBeGreaterThan(sheet.rowHeights[3])
  })
})

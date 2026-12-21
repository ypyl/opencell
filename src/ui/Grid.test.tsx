import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE, type ResolvedStyle } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { columnName } from './column-name'
import { Grid } from './Grid'

function sheetOf(rows: number, columns: number, cells: Map<string, string> = new Map()): Sheet {
  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: rows,
    columnCount: columns,
    columnWidths: new Array<number>(columns + 1).fill(96),
    rowHeights: new Array<number>(rows + 1).fill(24),
    merges: [],
    frozen: { rows: 0, columns: 0 },    hiddenRows: [],    hiddenColumns: [],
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
      [...cells].map(([key, display]) => [
        key,
        { type: 'text' as const, value: display, display, style: 0 },
      ]),
    ),
  }
}

const drawn = (style: Partial<ResolvedStyle> = {}): ResolvedStyle[] => [
  DEFAULT_STYLE,
  { ...DEFAULT_STYLE, ...style },
]

describe('the grid', () => {
  it('opens a sheet of a hundred thousand cells without drawing every cell', () => {
    const cells = new Map<string, string>()
    for (let row = 1; row <= 1000; row += 1) {
      for (let column = 1; column <= 100; column += 1) {
        cells.set(cellKey(row, column), `${row},${column}`)
      }
    }

    render(
      <Grid
        sheet={sheetOf(1000, 100, cells)}
        styles={drawn()}
        assumedViewport={{ width: 800, height: 600 }}
      />,
    )

    const count = screen.getAllByTestId('cell').length
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThan(2000)
  })

  it('keeps the row and column headers in view while scrolling', () => {
    render(
      <Grid sheet={sheetOf(1000, 200)} styles={drawn()} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const rowLabels = () => screen.getAllByTestId('row-header').map((node) => node.textContent)
    const columnLabels = () =>
      screen.getAllByTestId('column-header').map((node) => node.textContent)

    expect(rowLabels()).toContain('1')
    expect(columnLabels()).toContain('A')

    const viewport = screen.getByTestId('viewport')
    viewport.scrollTop = 480
    viewport.scrollLeft = 960
    fireEvent.scroll(viewport)

    expect(rowLabels()).toContain('21')
    expect(rowLabels()).not.toContain('1')
    expect(columnLabels()).toContain(columnName(11))
    expect(columnLabels()).not.toContain('A')
  })

  it('draws a cell in the appearance the model resolved', () => {
    const sheet = sheetOf(10, 10, new Map([[cellKey(1, 1), 'styled']]))
    sheet.cells.get(cellKey(1, 1))!.style = 1

    render(
      <Grid
        sheet={sheet}
        styles={drawn({ bold: true, fill: 'rgb(255, 255, 0)', color: 'rgb(255, 0, 0)', align: 'center' })}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const cell = screen.getByText('styled')

    expect(cell.parentElement?.style.fontWeight).toBe('600')
    expect(cell.parentElement?.style.background).toBe('rgb(255, 255, 0)')
    expect(cell.parentElement?.style.color).toBe('rgb(255, 0, 0)')
    expect(cell.parentElement?.style.textAlign).toBe('center')
    expect(cell.parentElement?.style.justifyContent).toBe('center')
  })

  it('draws a row at the height the model gives it', () => {
    const sheet = sheetOf(10, 10, new Map([[cellKey(2, 1), 'tall']]))
    sheet.rowHeights[2] = 60

    render(
      <Grid sheet={sheet} styles={drawn()} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const headers = screen.getAllByTestId('row-header')
    const second = headers.find((node) => node.textContent === '2')

    expect(second?.style.height).toBe('60px')
  })

  it('names columns past Z the way a workbook does', () => {
    expect(columnName(1)).toBe('A')
    expect(columnName(26)).toBe('Z')
    expect(columnName(27)).toBe('AA')
    expect(columnName(16384)).toBe('XFD')
  })
})
  it('draws a cell in the font the file names', () => {
    const sheet = sheetOf(10, 10, new Map([[cellKey(1, 1), 'styled']]))
    sheet.cells.get(cellKey(1, 1))!.style = 1

    render(
      <Grid
        sheet={sheet}
        styles={drawn({ family: 'Calibri Light' })}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(screen.getByText('styled').parentElement?.style.fontFamily).toBe('Calibri Light, sans-serif')
  })
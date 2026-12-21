import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet, type SheetTable } from '../model/types'
import { Grid } from './Grid'

const sheetWith = (tables: SheetTable[], fills: Record<string, string> = {}): Sheet => {
  const rows = 6
  const columns = 4
  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: rows,
    columnCount: columns,
    columnWidths: new Array<number>(columns + 1).fill(96),
    rowHeights: new Array<number>(rows + 1).fill(24),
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
    tables,
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: new Map(
      ['A1', 'A2', 'A3'].map((reference) => {
        const row = Number(reference.slice(1))
        return [
          cellKey(row, 1),
          { type: 'text' as const, value: reference, display: reference, style: fills[reference] ? 1 : 0 },
        ]
      }),
    ),
  }
}

const table: SheetTable = {
  fromRow: 1,
  fromColumn: 1,
  toRow: 6,
  toColumn: 3,
  headerFill: 'rgb(200, 50, 50)',
  headerColor: 'rgb(255, 255, 255)',
  headerBold: true,
  bandFill: 'rgb(248, 203, 173)',
  bandAltFill: null,
  banded: true,
  headerAlign: null,
  headerValign: null,
  dataAlign: null,
  dataValign: null,
}

const styles = [DEFAULT_STYLE, { ...DEFAULT_STYLE, fill: 'rgb(0, 0, 255)' }]

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null

const background = (row: number, column: number) => {
  const element = cell(row, column)
  return element ? getComputedStyle(element).backgroundColor : null
}

describe('a table on the sheet', () => {
  it('draws a table header from the colours the file names', () => {
    render(
      <Grid sheet={sheetWith([table])} styles={styles} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(background(1, 1)).toBe('rgb(200, 50, 50)')
    expect(cell(1, 1)?.style.color).toBe('rgb(255, 255, 255)')
    expect(cell(1, 1)?.style.fontWeight).toBe('600')
  })

  it('draws the bands a table asks for', () => {
    render(
      <Grid sheet={sheetWith([table])} styles={styles} assumedViewport={{ width: 600, height: 400 }} />,
    )

    // Data rows alternate: the first one is banded, the second is not.
    expect(background(2, 1)).toBe('rgb(248, 203, 173)')
    expect(background(3, 1)).toBe('rgba(0, 0, 0, 0)')
    expect(background(4, 1)).toBe('rgb(248, 203, 173)')
  })

  it('draws the two tones a built-in style alternates', () => {
    render(
      <Grid
        sheet={sheetWith([
          {
            ...table,
            bandFill: 'rgb(180, 199, 231)',
            bandAltFill: 'rgb(218, 227, 243)',
          },
        ])}
        styles={styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(background(2, 1)).toBe('rgb(180, 199, 231)')
    expect(background(3, 1)).toBe('rgb(218, 227, 243)')
    expect(background(4, 1)).toBe('rgb(180, 199, 231)')
  })

  it('draws the alignment the table gives its header and data rows', () => {
    const sheet = sheetWith([
      {
        ...table,
        headerAlign: 'left',
        headerValign: 'middle',
        dataAlign: 'center',
        dataValign: 'bottom',
      },
    ])
    // A neighbour holds content, so the cells do not spill across columns.
    for (let row = 1; row <= 4; row += 1) {
      sheet.cells.set(cellKey(row, 2), {
        type: 'text' as const,
        value: 'x',
        display: 'x',
        style: 0,
      })
    }

    render(
      <Grid
        sheet={sheet}
        styles={styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(cell(1, 1)?.style.textAlign).toBe('left')
    expect(cell(1, 1)?.style.alignItems).toBe('center')
    expect(cell(2, 1)?.style.textAlign).toBe('center')
    expect(cell(2, 1)?.style.alignItems).toBe('flex-end')
    expect(cell(2, 1)?.style.justifyContent).toBe('center')
    expect(cell(2, 1)?.querySelector<HTMLElement>('span')?.style.width).toBe('100%')
    // A data row without a band still takes the table's alignment.
    expect(cell(3, 1)?.style.textAlign).toBe('center')
    expect(cell(4, 1)?.style.textAlign).toBe('center')
  })

  it('draws a custom table style fill and border under a cell style', () => {
    const green = { color: 'rgb(0, 128, 0)', width: 1 }
    render(
      <Grid
        sheet={sheetWith([
          {
            ...table,
            headerFill: null,
            headerBorder: { bottom: { color: 'rgb(255, 0, 0)', width: 1 } },
            bandFill: 'rgb(255, 242, 204)',
            bandAltFill: 'rgb(221, 238, 255)',
            tableBorder: { left: green, right: green, top: green, bottom: green },
            verticalBorder: green,
            horizontalBorder: green,
          },
        ])}
        styles={styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(cell(1, 1)?.style.borderBottom).toBe('1px solid rgb(255, 0, 0)')
    expect(cell(2, 1)?.style.borderRight).toBe('1px solid rgb(0, 128, 0)')
    expect(cell(2, 2)?.style.borderBottom).toBe('1px solid rgb(0, 128, 0)')
    expect(background(2, 1)).toBe('rgb(255, 242, 204)')
    expect(background(3, 1)).toBe('rgb(221, 238, 255)')
    expect(background(6, 1)).toBe('rgb(255, 242, 204)')
  })

  it('keeps a fill the cell carries itself', () => {
    render(
      <Grid
        sheet={sheetWith([table], { A2: 'blue' })}
        styles={styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(background(2, 1)).toBe('rgb(0, 0, 255)')
  })
})

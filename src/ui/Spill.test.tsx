import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Cell, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetOf(cells: [number, number, string, 'text' | 'number'][]): Sheet {
  const rows = 6
  const columns = 8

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
      tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: new Map(
      cells.map(([row, column, display, type]) => [
        cellKey(row, column),
        { type, value: display, display, style: 0 } as Cell,
      ]),
    ),
  }
}

const at = (row: number, column: number) =>
  document.querySelector(`[data-testid="cell"][data-row="${row}"][data-column="${column}"]`)

describe('long text', () => {
  it('runs a long text over the empty cells beside it', () => {
    render(
      <Grid
        sheet={sheetOf([[1, 1, 'Quarterly revenue by region', 'text']])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    const cell = at(1, 1) as HTMLElement | null
    expect(cell?.dataset.spill).toBe('true')
    expect(cell?.style.overflow).toBe('visible')
    expect(cell?.style.zIndex).toBe('1')
  })

  it('stops at the first cell that holds something', () => {
    render(
      <Grid
        sheet={sheetOf([
          [1, 1, 'Quarterly revenue by region', 'text'],
          [1, 2, 'occupied', 'text'],
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    expect((at(1, 1) as HTMLElement | null)?.dataset.spill).toBeUndefined()
    expect(screen.getByText('occupied')).toBeInTheDocument()
  })

  it('leaves a number in its own cell', () => {
    render(
      <Grid
        sheet={sheetOf([[1, 1, '123456789012', 'number']])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    expect((at(1, 1) as HTMLElement | null)?.dataset.spill).toBeUndefined()
  })
})

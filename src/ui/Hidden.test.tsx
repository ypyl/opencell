import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetOf(hiddenRows: number[], hiddenColumns: number[]): Sheet {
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
    hiddenRows,
    hiddenColumns,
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
      [
        [1, 1, 'a'],
        [2, 1, 'gone-row'],
        [3, 1, 'kept'],
        [1, 2, 'gone-column'],
        [1, 3, 'c'],
      ].map(([row, column, display]) => [
        cellKey(Number(row), Number(column)),
        { type: 'text' as const, value: String(display), display: String(display), style: 0 },
      ]),
    ),
  }
}

const headers = () => screen.getAllByTestId('row-header').map((node) => node.textContent)

describe('a sheet with hidden rows and columns', () => {
  it('keeps a hidden row out of the grid', () => {
    render(
      <Grid sheet={sheetOf([2], [])} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )

    expect(document.querySelectorAll('[data-testid="cell"][data-row="2"]')).toHaveLength(0)
    expect(screen.queryByText('gone-row')).toBeNull()
    expect(screen.getByText('a')).toBeInTheDocument()
  })

  it('keeps a hidden column out of the grid', () => {
    render(
      <Grid sheet={sheetOf([], [2])} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )

    expect(document.querySelectorAll('[data-testid="cell"][data-column="2"]')).toHaveLength(0)
    expect(screen.queryByText('gone-column')).toBeNull()
    expect(screen.getByText('c')).toBeInTheDocument()
  })

  it('numbers the rows after a hidden one as the file does', () => {
    render(
      <Grid sheet={sheetOf([2], [])} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )

    expect(headers().slice(0, 4)).toEqual(['1', '3', '4', '5'])
    expect(screen.getByText('3', { selector: '[data-testid="row-header"]' }).style.top).toBe('24px')
  })
})

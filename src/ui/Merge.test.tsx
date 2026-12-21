import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type MergeRange, type Sheet } from '../model/types'
import { Grid } from './Grid'

const styles = [DEFAULT_STYLE]

function sheetWith(
  rows: number,
  columns: number,
  cells: [number, number, string][],
  merges: MergeRange[] = [],
): Sheet {
  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: rows,
    columnCount: columns,
    columnWidths: new Array<number>(columns + 1).fill(96),
    rowHeights: new Array<number>(rows + 1).fill(24),
    merges,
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
      cells.map(([row, column, display]) => [
        cellKey(row, column),
        { type: 'text' as const, value: display, display, style: 0 },
      ]),
    ),
  }
}

describe('a merged range', () => {
  it('draws a merged range as one cell showing its first value', () => {
    render(
      <Grid
        sheet={sheetWith(4, 3, [[1, 1, 'title']], [{ r1: 1, c1: 1, r2: 3, c2: 2 }])}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    const merges = screen.getAllByTestId('merge')
    expect(merges).toHaveLength(1)
    expect(merges[0].textContent).toBe('title')
    expect(merges[0].style.width).toBe('192px')
    expect(merges[0].style.height).toBe('72px')

    // 12 cells minus the 6 the merge covers.
    expect(screen.getAllByTestId('cell')).toHaveLength(6)
  })

  it('draws the cells around a merged range at their own place', () => {
    render(
      <Grid
        sheet={sheetWith(
          4,
          3,
          [
            [1, 1, 'title'],
            [1, 3, 'right'],
            [4, 1, 'below'],
          ],
          [{ r1: 1, c1: 1, r2: 3, c2: 2 }],
        )}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    const right = screen.getByText('right').parentElement!
    const below = screen.getByText('below').parentElement!

    // Positions are relative to the pane that draws the cell, which starts after
    // the row header and the frozen band.
    expect(right.style.left).toBe(`${2 * 96}px`)
    expect(right.parentElement?.style.top).toBe('0px')
    expect(below.style.left).toBe('0px')
    expect(below.parentElement?.style.top).toBe(`${3 * 24}px`)
  })

  it('keeps showing a merged range while its first cell is out of view', () => {
    render(
      <Grid
        sheet={sheetWith(30, 3, [[1, 1, 'tall']], [{ r1: 1, c1: 1, r2: 20, c2: 2 }])}
        styles={styles}
        assumedViewport={{ width: 800, height: 300 }}
      />,
    )

    const viewport = screen.getByTestId('viewport')
    viewport.scrollTop = 216
    fireEvent.scroll(viewport)

    const merge = screen.getByTestId('merge')
    expect(merge.textContent).toBe('tall')
    expect(merge.style.height).toBe(`${20 * 24}px`)
  })
})

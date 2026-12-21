import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

const styles = [DEFAULT_STYLE]

function sheetOf(frozen: { rows: number; columns: number }): Sheet {
  const rows = 30
  const columns = 40

  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: rows,
    columnCount: columns,
    columnWidths: new Array<number>(columns + 1).fill(96),
    rowHeights: new Array<number>(rows + 1).fill(24),
    merges: [],
    frozen,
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
    cells: new Map([
      [cellKey(1, 1), { type: 'text' as const, value: 'origin', display: 'origin', style: 0 }],
      [cellKey(30, 40), { type: 'text' as const, value: 'corner', display: 'corner', style: 0 }],
    ]),
  }
}

function scroll(top: number, left: number) {
  const viewport = screen.getByTestId('viewport')
  viewport.scrollTop = top
  viewport.scrollLeft = left
  fireEvent.scroll(viewport)
}

const cellsAt = (attribute: 'data-row' | 'data-column', value: number) =>
  document.querySelectorAll(`[data-testid="cell"][${attribute}="${value}"]`)

describe('a sheet with frozen rows and columns', () => {
  it('keeps frozen rows in view while scrolling down', () => {
    render(
      <Grid
        sheet={sheetOf({ rows: 1, columns: 0 })}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    scroll(480, 0)

    expect(cellsAt('data-row', 1).length).toBeGreaterThan(0)
  })

  it('keeps frozen columns in view while scrolling right', () => {
    render(
      <Grid
        sheet={sheetOf({ rows: 0, columns: 1 })}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    scroll(0, 960)

    expect(cellsAt('data-column', 1).length).toBeGreaterThan(0)
  })

  it('scrolls the whole sheet when the file freezes nothing', () => {
    render(
      <Grid
        sheet={sheetOf({ rows: 0, columns: 0 })}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    scroll(480, 0)

    expect(cellsAt('data-row', 1)).toHaveLength(0)
  })

  it('draws every frozen pane on the paper background', () => {
    render(
      <Grid
        sheet={sheetOf({ rows: 1, columns: 1 })}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    const panes = screen.getAllByTestId('frozen-pane')
    expect(panes).toHaveLength(3)
    for (const pane of panes) {
      expect(pane).toHaveStyle({ backgroundColor: 'rgb(255, 255, 255)' })
    }
  })

  it('keeps the row and column headers beside the frozen cells after a scroll', () => {
    render(
      <Grid
        sheet={sheetOf({ rows: 1, columns: 1 })}
        styles={styles}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )

    scroll(480, 960)

    expect(document.querySelector('[data-testid="column-header"][data-column="1"]')).not.toBeNull()
    expect(document.querySelector('[data-testid="row-header"][data-row="1"]')).not.toBeNull()
  })
})

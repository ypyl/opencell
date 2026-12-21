import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetWith(link?: string): Sheet {
  const rows = 6
  const columns = 6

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
    cells: new Map([
      [cellKey(1, 1), { type: 'text' as const, value: 'ticket', display: 'ticket', style: 0, link }],
    ]),
  }
}

describe('a linked cell', () => {
  it('draws a linked cell as a link', () => {
    render(
      <Grid
        sheet={sheetWith('https://example.com/ticket/1')}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const link = screen.getByTestId('link')
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('https://example.com/ticket/1')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.textContent).toBe('ticket')
  })

  it('opens the target in a new tab', () => {
    render(
      <Grid
        sheet={sheetWith('https://example.com/ticket/1')}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const rel = screen.getByTestId('link').getAttribute('rel') ?? ''
    expect(rel).toContain('noopener')
    expect(rel).toContain('noreferrer')
  })

  it('wraps a linked cell and keeps its colour when the style wraps', () => {
    const sheet = sheetWith('https://example.com/a/long/path')
    sheet.cells.get(cellKey(1, 1))!.style = 1

    render(
      <Grid
        sheet={sheet}
        styles={[DEFAULT_STYLE, { ...DEFAULT_STYLE, wrap: true, color: 'rgb(0, 0, 255)' }]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const link = screen.getByTestId('link')
    expect(link.style.whiteSpace).toBe('pre-wrap')
    expect(link.style.color).toBe('inherit')
    const cell = document.querySelector(
      '[data-testid="cell"][data-row="1"][data-column="1"]',
    ) as HTMLElement
    expect(cell).toHaveStyle({ color: 'rgb(0, 0, 255)' })
  })

  it('draws a cell with no link as plain text', () => {
    render(
      <Grid sheet={sheetWith()} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(screen.queryByTestId('link')).toBeNull()
    expect(screen.getByText('ticket')).toBeInTheDocument()
  })
})

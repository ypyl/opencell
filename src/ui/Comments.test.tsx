import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetWith(comments?: Map<string, { text: string; author: string | null }>): Sheet {
  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: 5,
    columnCount: 5,
    columnWidths: new Array<number>(6).fill(96),
    rowHeights: new Array<number>(6).fill(24),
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
      [
        cellKey(1, 1),
        { type: 'text' as const, value: 'value', display: 'value', style: 0 },
      ],
    ]),
    ...(comments ? { comments } : {}),
  }
}

describe('cell comments in the viewer', () => {
  it('marks a cell that carries a comment', () => {
    render(
      <Grid
        sheet={sheetWith(new Map([[cellKey(1, 1), { text: 'Source note', author: 'Ada' }]]))}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(screen.getByTestId('comment-marker')).toBeInTheDocument()
    expect(screen.getByText('value')).toBeInTheDocument()
  })

  it('shows the comment text and author on the indicator', () => {
    render(
      <Grid
        sheet={sheetWith(new Map([[cellKey(1, 1), { text: 'Source note', author: 'Ada' }]]))}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const marker = screen.getByTestId('comment-marker')
    expect(marker).toHaveAttribute('title', 'Ada:\nSource note')
    expect(marker).toHaveAttribute('aria-label', 'Ada:\nSource note')
    expect(marker).toHaveAttribute('tabindex', '0')
  })

  it('draws a cell with no comment unchanged', () => {
    render(
      <Grid sheet={sheetWith()} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(screen.queryByTestId('comment-marker')).not.toBeInTheDocument()
    expect(screen.getByText('value')).toBeInTheDocument()
  })
})

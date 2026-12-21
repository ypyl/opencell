import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Cell, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetWith(cell: Cell): Sheet {
  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: 5,
    columnCount: 4,
    columnWidths: new Array<number>(5).fill(120),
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
    cells: new Map([[cellKey(1, 1), cell]]),
  }
}

const accountingCell: Cell = {
  type: 'number',
  value: 2000,
  display: ' $2,000.00 ',
  accounting: { left: ' $', right: '2,000.00 ' },
  style: 0,
}

describe('an accounting format with a fill token', () => {
  it('draws its two sides at opposite edges of the cell', () => {
    render(
      <Grid
        sheet={sheetWith(accountingCell)}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const drawn = screen.getByTestId('accounting')
    expect(drawn.style.justifyContent).toBe('space-between')
    const parts = drawn.querySelectorAll('span')
    expect(parts[0].textContent).toBe(' $')
    expect(parts[1].textContent).toBe('2,000.00 ')
  })

  it('keeps an edited cell as plain text', () => {
    render(
      <Grid
        sheet={sheetWith(accountingCell)}
        styles={[DEFAULT_STYLE]}
        edits={new Map([['1:1', 'edited']])}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(screen.queryByTestId('accounting')).not.toBeInTheDocument()
    expect(screen.getByText('edited')).toBeInTheDocument()
  })
})

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

const sheet: Sheet = {
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 4,
  columnCount: 3,
  columnWidths: new Array<number>(4).fill(96),
  rowHeights: new Array<number>(5).fill(24),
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
    [cellKey(1, 1), { type: 'text' as const, value: 'x', display: 'x', style: 1 }],
  ]),
}

const styles = [
  DEFAULT_STYLE,
  {
    ...DEFAULT_STYLE,
    border: {
      bottom: { color: 'rgb(0, 0, 0)', width: 1, dash: 'dashed' as const },
      top: { color: 'rgb(0, 0, 0)', width: 3, dash: 'double' as const },
    },
  },
]

describe('a cell with a styled border', () => {
  it('draws the border dashed and double as the file names them', () => {
    render(
      <Grid sheet={sheet} styles={styles} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const cell = document.querySelector(
      '[data-testid="cell"][data-row="1"][data-column="1"]',
    ) as HTMLElement
    expect(cell.style.borderBottom).toBe('1px dashed rgb(0, 0, 0)')
    expect(cell.style.borderTop).toBe('3px double rgb(0, 0, 0)')
  })
})

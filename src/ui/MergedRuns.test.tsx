import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

const sheet: Sheet = {
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 3,
  columnCount: 4,
  columnWidths: new Array<number>(5).fill(96),
  rowHeights: new Array<number>(4).fill(24),
  merges: [{ r1: 1, c1: 1, r2: 1, c2: 3 }],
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
      {
        type: 'text' as const,
        value: 'Version B (a date) a private cell label',
        display: 'Version B (a date) a private cell label',
        style: 0,
        runs: [
          { text: 'Version B (a date) ' },
          { text: 'a private cell label', bold: true, color: 'rgb(255, 0, 0)' },
        ],
      },
    ],
  ]),
}

describe('a merged cell of several runs', () => {
  it('draws each run in the font that run states', () => {
    render(<Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />)

    const runs = [...document.querySelectorAll('[data-testid="merge"] span span')] as HTMLElement[]
    expect(runs).toHaveLength(2)
    expect(runs[1].textContent).toBe('a private cell label')
    expect(runs[1].style.color).toBe('rgb(255, 0, 0)')
    expect(runs[1].style.fontWeight).toBe('600')
  })
})

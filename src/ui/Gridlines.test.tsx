import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

const sheetWith = (gridlines: boolean): Sheet => ({
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 3,
  columnCount: 3,
  columnWidths: new Array<number>(4).fill(96),
  rowHeights: new Array<number>(4).fill(24),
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
  gridlines,
  zoom: 1,
  cells: new Map([[cellKey(1, 1), { type: 'text' as const, value: 'x', display: 'x', style: 0 }]]),
})

const draw = (gridlines: boolean) => {
  render(
    <Grid sheet={sheetWith(gridlines)} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
  )
  const cell = document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]') as HTMLElement
  return cell.style.borderBottom
}

describe('a sheet and its gridlines', () => {
  it('draws a sheet with hidden gridlines without them', () => {
    expect(draw(false)).toBe('1px solid transparent')
  })

  it('keeps the gridlines a sheet shows', () => {
    expect(draw(true)).toBe('1px solid rgb(214, 214, 214)')
  })
})

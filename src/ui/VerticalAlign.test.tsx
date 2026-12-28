import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE, type ResolvedStyle } from '../model/style'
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
    [cellKey(1, 1), { type: 'text' as const, value: 'default', display: 'default', style: 0 }],
    [cellKey(1, 2), { type: 'text' as const, value: 'top', display: 'top', style: 1 }],
    [cellKey(1, 3), { type: 'text' as const, value: 'middle', display: 'middle', style: 2 }],
    [cellKey(1, 4), { type: 'text' as const, value: 'bottom', display: 'bottom', style: 3 }],
  ]),
}

const styles: ResolvedStyle[] = [
  DEFAULT_STYLE,
  { ...DEFAULT_STYLE, valign: 'top' },
  { ...DEFAULT_STYLE, valign: 'middle' },
  { ...DEFAULT_STYLE, valign: 'bottom' },
]

const align = (column: number) => {
  const cell = document.querySelector(
    `[data-testid="cell"][data-row="1"][data-column="${column}"]`,
  ) as HTMLElement
  return cell.style.alignItems
}

describe('the vertical alignment of a cell', () => {
  it('puts a cell with no vertical alignment at the bottom, and honours the rest', () => {
    render(<Grid sheet={sheet} styles={styles} assumedViewport={{ width: 600, height: 400 }} />)

    expect(align(1)).toBe('flex-end')
    expect(align(2)).toBe('flex-start')
    expect(align(3)).toBe('center')
    expect(align(4)).toBe('flex-end')
  })
})

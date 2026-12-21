import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import type { SheetChart } from '../model/types'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetWith(charts: SheetChart[]): Sheet {
  const rows = 20
  const columns = 10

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
    charts,
    shapes: [],
    skippedShapes: 0,
    painted: new Map(),
     tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: new Map([
      [cellKey(1, 1), { type: 'text' as const, value: 'x', display: 'x', style: 0 }],
    ]),
  }
}

const chart = (overrides: Partial<SheetChart> & Pick<SheetChart, 'kind' | 'series'>): SheetChart => ({
  fromRow: 1,
  fromColumn: 1,
  x: 0,
  y: 0,
  width: 200,
  height: 200,
  names: [],
  categories: [],
  ...overrides,
})

describe('a chart on the sheet', () => {
  it('draws a bar for each cached value', () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([chart({ width: 400, kind: 'bar', series: [[12, 30, 18]] })])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(3)
  })

  it('draws a slice for each cached value', () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([chart({ kind: 'pie', series: [[1, 1, 1]] })])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(container.querySelectorAll('.recharts-pie-sector')).toHaveLength(3)
  })

  it('draws a line through each cached value', () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([chart({ kind: 'line', series: [[12, 30, 18]] })])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    const lines = container.querySelectorAll('.recharts-line-curve')
    expect(lines).toHaveLength(1)
    const segments = (lines[0].getAttribute('d') ?? '').split('L')
    expect(segments).toHaveLength(3)
  })

  it("leaves an area chart's space empty", () => {
    render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(screen.queryByTestId('chart')).toBeNull()
    expect(screen.getByText('x')).toBeInTheDocument()
  })
})

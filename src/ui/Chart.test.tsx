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

  it('draws a filled area through each cached value', () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([chart({ width: 400, kind: 'area', series: [[12, 30, 18]] })])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(container.querySelectorAll('.recharts-area-area')).toHaveLength(1)
    const curve = container.querySelector('.recharts-area-curve')?.getAttribute('d') ?? ''
    expect(curve.split('L')).toHaveLength(3)
  })

  it('draws a point for each cached coordinate', () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([
          chart({
            width: 400,
            kind: 'scatter',
            series: [[10, 20, 30]],
            xValues: [[1, 3, 5]],
            names: ['Points'],
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(screen.getByTestId('chart')).toHaveAttribute('data-kind', 'scatter')
    const symbols = [...container.querySelectorAll('.recharts-scatter-symbol .recharts-symbols')]
    expect(symbols).toHaveLength(3)
    const xs = symbols.map((symbol) => Number(symbol.getAttribute('cx')))
    expect(xs[0]).toBeLessThan(xs[1]!)
    expect(xs[1]).toBeLessThan(xs[2]!)
    expect(screen.getByText('Points')).toBeInTheDocument()
  })

  it("draws a closed shape through each category's value", () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([
          chart({
            width: 400,
            kind: 'radar',
            series: [[12, 30, 18]],
            categories: ['A', 'B', 'C'],
            names: ['Score'],
          }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(screen.getByTestId('chart')).toHaveAttribute('data-kind', 'radar')
    const polygons = container.querySelectorAll('.recharts-radar-polygon')
    expect(polygons).toHaveLength(1)
    const shape = polygons[0]!.querySelector('path')?.getAttribute('d') ?? ''
    expect(shape.match(/L/g)).toHaveLength(3)
  })

  it('draws a ring slice for each cached value', () => {
    const { container } = render(
      <MantineProvider>
        <Grid
        sheet={sheetWith([
          chart({ width: 400, kind: 'doughnut', series: [[10, 20, 30]], categories: ['A', 'B', 'C'] }),
        ])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
      </MantineProvider>,
    )

    expect(container.querySelectorAll('.recharts-pie-sector')).toHaveLength(3)
    const legend = screen.getByTestId('pie-legend')
    expect(legend).toHaveTextContent('A')
    expect(legend).toHaveTextContent('B')
    expect(legend).toHaveTextContent('C')
  })
})

import { MantineProvider } from '@mantine/core'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import type { SheetChart } from '../model/types'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetWith(chart: Partial<SheetChart>): Sheet {
  const columns = 10
  const rows = 20
  const full: SheetChart = {
    fromRow: 1,
    fromColumn: 1,
    x: 0,
    y: 0,
    width: 400,
    height: 240,
    kind: 'line',
    series: [[12, 30, 18]],
    names: ['Series A'],
    categories: ['Version A', 'Version B', 'Version C'],
    ...chart,
  }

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
    charts: [full],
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

function renderChart(chart: Partial<SheetChart> = {}) {
  return render(
    <MantineProvider>
      <Grid
        sheet={sheetWith(chart)}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 600 }}
      />
    </MantineProvider>,
  )
}

describe('a chart draws its panel, axes, labels and legend', () => {
  it('draws a chart on a panel covering the cells behind it', () => {
    const { container } = renderChart()

    const panel = screen.getByTestId('chart')
    expect(panel).toHaveStyle({ position: 'absolute', backgroundColor: 'rgb(255, 255, 255)' })
    expect(panel.style.borderStyle).toBe('solid')
    expect(Number(panel.style.zIndex)).toBeGreaterThan(0)
    expect(panel.querySelector('.recharts-surface')).not.toBeNull()
    expect(container.querySelector('[data-testid="cell"]')).not.toBeNull()
  })

  it('draws the value axis with gridlines and tick labels', () => {
    const { container } = renderChart({ kind: 'bar' })

    const gridLines = container.querySelectorAll('.recharts-cartesian-grid-horizontal line')
    expect(gridLines.length).toBeGreaterThan(0)

    const ticks = [...container.querySelectorAll('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')]
    expect(ticks.length).toBeGreaterThan(0)
    const labels = ticks.map((tick) => Number(tick.textContent))
    expect(Math.max(...labels)).toBeGreaterThanOrEqual(30)
    expect(labels).toContain(0)
  })

  it('draws the category labels under the plot', () => {
    const { container } = renderChart()

    const labels = [...container.querySelectorAll('.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value')]
    expect(labels.map((label) => label.textContent)).toEqual(['Version A', 'Version B', 'Version C'])
  })

  it('draws a legend naming each series', () => {
    renderChart({ series: [[12, 30, 18], [5, 10, 15]], names: ['Alpha', 'Beta'], categories: ['A', 'B', 'C'] })

    const legend = document.querySelector('.recharts-legend-wrapper')
    expect(legend).not.toBeNull()
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    const swatches = legend?.querySelectorAll('*') ?? []
    expect([...swatches].some((node) => (node as HTMLElement).style.backgroundColor !== '')).toBe(true)
  })

  it('draws the title text the file stores', () => {
    const { container } = renderChart({ title: 'Quarterly Sales' })

    const title = screen.getByTestId('chart-title')
    expect(title).toHaveTextContent('Quarterly Sales')
    const surface = container.querySelector('.recharts-surface')
    expect(surface).not.toBeNull()
    expect(title.compareDocumentPosition(surface!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('draws the fallback title when the title element is empty', () => {
    renderChart({ title: 'Chart Title' })

    expect(screen.getByTestId('chart-title')).toHaveTextContent('Chart Title')
  })

  it('draws no title when the chart deletes its title', () => {
    renderChart()

    expect(screen.queryByTestId('chart-title')).toBeNull()
  })

  it('draws no title when the chart has no title element', () => {
    renderChart({ kind: 'pie', series: [[1, 1, 1]] })

    expect(screen.queryByTestId('chart-title')).toBeNull()
  })

  it('draws bars and lines in a combined chart', () => {
    const { container } = renderChart({
      kind: 'bar',
      series: [[12, 1]],
      names: [],
      categories: ['A', 'B'],
      extraPlots: [
        {
          kind: 'line',
          series: [[13, 3]],
          names: ['Trend'],
          colors: ['rgb(237, 125, 49)'],
        },
      ],
    })

    expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(2)
    expect(container.querySelectorAll('.recharts-line-curve')).toHaveLength(1)
  })

  it('draws bars and areas in a combined chart', () => {
    const { container } = renderChart({
      kind: 'bar',
      series: [[12, 1]],
      names: [],
      categories: ['A', 'B'],
      extraPlots: [
        {
          kind: 'area',
          series: [[13, 3]],
          names: ['Trend'],
          colors: ['rgb(237, 125, 49)'],
        },
      ],
    })

    expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(2)
    expect(container.querySelectorAll('.recharts-area-area')).toHaveLength(1)
  })

  it('draws a numbered legend for a pie chart without category labels', () => {
    renderChart({
      kind: 'pie',
      series: [[10, 12, 14, 9, 15, 17]],
      names: [],
      categories: [],
    })

    const legend = screen.getByTestId('pie-legend')
    expect(legend).toHaveTextContent('1')
    expect(legend).toHaveTextContent('6')
    expect(legend.querySelectorAll('[data-testid="pie-legend-item"]')).toHaveLength(6)
    expect(screen.getByTestId('chart').contains(legend)).toBe(true)
  })

  it('draws each series in the colour the chart supplies', () => {
    const { container } = renderChart({
      series: [[12, 30, 18], [5, 10, 15]],
      colors: ['rgb(192, 80, 77)', 'rgb(79, 129, 189)'],
      palette: ['rgb(79, 129, 189)', 'rgb(192, 80, 77)'],
    })

    const lines = [...container.querySelectorAll('.recharts-line-curve')]
    expect(lines[0].getAttribute('stroke')).toBe('rgb(192, 80, 77)')
    expect(lines[1].getAttribute('stroke')).toBe('rgb(79, 129, 189)')
  })
})

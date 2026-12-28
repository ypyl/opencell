import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE } from '../model/style'
import type { ConditionalRule } from '../model/conditional'
import { parseFormula } from '../model/conditional-formula'
import { cellKey, type Sheet } from '../model/types'
import { Grid } from './Grid'

function sheetWith(values: [number, string][], conditional: ConditionalRule[]): Sheet {
  const rows = 10
  const columns = 4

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
    conditional,
    charts: [],
     shapes: [],
     skippedShapes: 0,
     painted: new Map(),
      tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: new Map(
      values.map(([row, display]) => [
        cellKey(row, 1),
        {
          type: 'text' as const,
          value: display,
          display,
          style: 0,
        },
      ]),
    ),
  }
}

const range = { r1: 1, c1: 1, r2: 10, c2: 1 }
const at = (row: number) =>
  document.querySelector(`[data-testid="cell"][data-row="${row}"][data-column="1"]`) as HTMLElement | null

describe('a conditional rule', () => {
  it('leaves a cell whose value does not satisfy the rule unchanged', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: { fill: 'rgb(255, 0, 0)' },
      test: { kind: 'text', mode: 'contains', text: 'never' },
    }

    render(
      <Grid
        sheet={sheetWith([[1, 'twenty']], [rule])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(at(1)?.style.background).toBe('')
  })

  it('styles a cell that contains the rule text', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: { bold: true },
      test: { kind: 'text', mode: 'contains', text: 'overdue' },
    }

    render(
      <Grid
        sheet={sheetWith([[1, 'Invoice overdue']], [rule])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(at(1)?.style.fontWeight).toBe('600')
  })

  it("gives a value between them a shade between the two", () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'scale',
        stops: [
          { at: 0, color: 'rgb(0, 0, 0)' },
          { at: 10, color: 'rgb(200, 0, 0)' },
        ],
      },
    }

    const sheet = sheetWith([[1, 'x']], [rule])
    sheet.cells.get(cellKey(1, 1))!.value = 5

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(at(1)?.style.background).toBe('rgb(100, 0, 0)')
  })

  it("styles a cell whose text equals the rule's text", () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: { fill: 'rgb(183, 225, 205)' },
      test: { kind: 'compare', operator: 'equal', value: 'Use' },
    }

    render(
      <Grid
        sheet={sheetWith([[1, 'Use'], [2, "Don't Use"]], [rule])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(at(1)?.style.background).toBe('rgb(183, 225, 205)')
    expect(at(2)?.style.background).toBe('')
  })

  it("styles a cell whose text does not equal the rule's text", () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: { fill: 'rgb(252, 232, 178)' },
      test: { kind: 'compare', operator: 'notEqual', value: 'Use' },
    }

    render(
      <Grid
        sheet={sheetWith([[1, 'Use'], [2, "Don't Use"]], [rule])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(at(1)?.style.background).toBe('')
    expect(at(2)?.style.background).toBe('rgb(252, 232, 178)')
  })

  it('draws a conditional fill and border while keeping the cell border', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {
        fill: 'rgb(255, 242, 204)',
        border: { left: { color: 'rgb(255, 153, 0)', width: 1 }, right: { color: 'rgb(255, 153, 0)', width: 1 } },
      },
      test: { kind: 'compare', operator: 'notEqual', value: '' },
    }
    const base = {
      ...DEFAULT_STYLE,
      fill: 'rgb(255, 255, 255)',
      border: { bottom: { color: 'rgb(0, 0, 0)', width: 1 } },
    }

    render(
      <Grid
        sheet={sheetWith([[1, 'test']], [rule])}
        styles={[base]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const cell = at(1)!
    expect(cell.style.background).toBe('rgb(255, 242, 204)')
    expect(cell.style.borderLeft).toBe('1px solid rgb(255, 153, 0)')
    expect(cell.style.borderBottom).toBe('1px solid rgb(0, 0, 0)')
  })

  it('paints the lowest value of a scale in its first colour', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'scale',
        stops: [
          { at: 0, color: 'rgb(0, 0, 0)' },
          { at: 10, color: 'rgb(200, 0, 0)' },
        ],
      },
    }

    const sheet = sheetWith([[1, 'x']], [rule])
    sheet.cells.get(cellKey(1, 1))!.value = 0

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(at(1)?.style.background).toBe('rgb(0, 0, 0)')
  })

  it('draws a data bar behind the value in the grid', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'dataBar',
        low: 0,
        high: 10,
        color: 'rgb(0, 112, 192)',
        showValue: true,
        minLength: 10,
        maxLength: 90,
      },
    }
    const sheet = sheetWith([[1, '']], [rule])
    sheet.cells.set(cellKey(1, 1), { type: 'number', value: 5, display: '5', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const bar = screen.getByTestId('data-bar')
    expect(bar.style.width).toBe('50%')
    expect(bar.style.background).toBe('rgb(0, 112, 192)')
    expect(at(1)?.textContent).toBe('5')
  })

  it('hides the value under a data bar when the rule says so', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'dataBar',
        low: 0,
        high: 10,
        color: 'rgb(0, 112, 192)',
        showValue: false,
        minLength: 10,
        maxLength: 90,
      },
    }
    const sheet = sheetWith([[1, '']], [rule])
    sheet.cells.set(cellKey(1, 1), { type: 'number', value: 5, display: '5', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(screen.getByTestId('data-bar').style.width).toBe('50%')
    expect(at(1)?.textContent).toBe('')
  })

  it('draws a negative data bar with its border and axis', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'dataBar',
        low: -100,
        high: 100,
        color: 'rgb(0, 112, 192)',
        showValue: true,
        minLength: 0,
        maxLength: 100,
        borderColor: 'rgb(255, 192, 0)',
        negativeColor: 'rgb(192, 0, 0)',
        negativeBorderColor: 'rgb(112, 48, 160)',
        axisColor: 'rgb(128, 128, 128)',
      },
    }
    const sheet = sheetWith([[2, '']], [rule])
    sheet.cells.set(cellKey(2, 1), { type: 'number', value: -25, display: '-25', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const bar = screen.getByTestId('data-bar')
    expect(bar.style.left).toBe('25%')
    expect(bar.style.width).toBe('25%')
    expect(bar.style.background).toBe('rgb(192, 0, 0)')
    expect(bar.style.border).toContain('rgb(112, 48, 160)')
    const axis = screen.getByTestId('data-bar-axis')
    expect(axis.style.left).toBe('50%')
    expect(axis.style.background).toBe('rgb(128, 128, 128)')
  })

  it('draws a gradient data bar from its base toward its tip', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'dataBar',
        low: 0,
        high: 100,
        color: 'rgb(0, 112, 192)',
        showValue: true,
        minLength: 0,
        maxLength: 100,
        gradient: true,
      },
    }
    const sheet = sheetWith([[2, '']], [rule])
    sheet.cells.set(cellKey(2, 1), { type: 'number', value: 25, display: '25', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const bar = screen.getByTestId('data-bar')
    expect(bar.style.background).toContain('linear-gradient')
    expect(bar.style.background).toContain('rgb(0, 112, 192)')
    expect(bar.style.background).toContain('90deg')
  })

  it('draws a right-to-left data bar from the right edge', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'dataBar',
        low: 0,
        high: 100,
        color: 'rgb(0, 112, 192)',
        showValue: true,
        minLength: 0,
        maxLength: 100,
        direction: 'rightToLeft',
      },
    }
    const sheet = sheetWith([[2, '']], [rule])
    sheet.cells.set(cellKey(2, 1), { type: 'number', value: 25, display: '25', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const bar = screen.getByTestId('data-bar')
    expect(bar.style.left).toBe('75%')
    expect(bar.style.width).toBe('25%')
    expect(screen.queryByTestId('data-bar-axis')).toBeNull()
  })

  it('draws an icon beside the value in the grid', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'iconSet',
        iconSet: '3TrafficLights1',
        thresholds: [30, 60],
        showValue: true,
        reverse: false,
      },
    }
    const sheet = sheetWith([[1, '']], [rule])
    sheet.cells.set(cellKey(1, 1), { type: 'number', value: 50, display: '50', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    const icon = screen.getByTestId('conditional-icon')
    expect(icon.textContent).toBe('●')
    expect(icon.style.color).toBe('rgb(255, 192, 0)')
    expect(icon.getAttribute('data-icon-band')).toBe('1')
    expect(at(1)?.textContent).toContain('50')
  })

  it('hides the value under an icon set when the rule says so', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'iconSet',
        iconSet: '3Arrows',
        thresholds: [30, 60],
        showValue: false,
        reverse: false,
      },
    }
    const sheet = sheetWith([[1, '']], [rule])
    sheet.cells.set(cellKey(1, 1), { type: 'number', value: 50, display: '50', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(screen.getByTestId('conditional-icon').textContent).toBe('▶')
    expect(at(1)?.textContent).toBe('▶')
  })

  it('hides the icon for a custom band that chooses no icon', () => {
    const rule: ConditionalRule = {
      ranges: [range],
      style: {},
      test: {
        kind: 'iconSet',
        iconSet: '5Quarters',
        thresholds: [20, 40, 60, 80],
        showValue: true,
        reverse: false,
        icons: [
          { iconSet: '3ArrowsGray', index: 0 },
          { iconSet: 'NoIcons', index: 0 },
          { iconSet: '3Arrows', index: 1 },
          { iconSet: 'NoIcons', index: 0 },
          { iconSet: '3Arrows', index: 2 },
        ],
      },
    }
    const sheet = sheetWith([[1, '']], [rule])
    sheet.cells.set(cellKey(1, 1), { type: 'number', value: 30, display: '30', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(screen.queryByTestId('conditional-icon')).toBeNull()
    expect(at(1)?.textContent).toContain('30')
  })

  it('styles cells in the grid by a formula rule', () => {
    const expression = parseFormula('A1>10')
    expect(expression).not.toBeNull()
    const rule: ConditionalRule = {
      ranges: [range],
      style: { fill: 'rgb(255, 0, 0)' },
      test: { kind: 'formula', expression: expression! },
    }
    const sheet = sheetWith([[1, ''], [2, '']], [rule])
    sheet.cells.set(cellKey(1, 1), { type: 'number', value: 5, display: '5', style: 0 })
    sheet.cells.set(cellKey(2, 1), { type: 'number', value: 20, display: '20', style: 0 })

    render(
      <Grid sheet={sheet} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 600, height: 400 }} />,
    )

    expect(at(1)?.style.background).toBe('')
    expect(at(2)?.style.background).toBe('rgb(255, 0, 0)')
  })

  it('leaves a cell alone under a rule it cannot read', () => {
    render(
      <Grid
        sheet={sheetWith([[1, 'x']], [])}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(screen.getByText('x')).toBeInTheDocument()
    expect(at(1)?.style.background).toBe('')
  })
})

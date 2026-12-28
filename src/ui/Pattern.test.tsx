import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ConditionalRule } from '../model/conditional'
import { DEFAULT_STYLE, type FillPattern, type ResolvedStyle } from '../model/style'
import { cellKey, type Cell, type Sheet, type SheetShape } from '../model/types'
import { Grid } from './Grid'

const pattern: FillPattern = {
  kind: 'lightUp',
  foreground: 'rgb(255, 0, 0)',
  background: 'rgb(0, 0, 255)',
}

const patternStyle: ResolvedStyle = {
  ...DEFAULT_STYLE,
  fill: pattern.background,
  fillPattern: pattern,
}

function sheetWith(options: {
  cells?: Map<string, Cell>
  painted?: Map<string, number>
  merges?: Sheet['merges']
  conditional?: ConditionalRule[]
  shapes?: SheetShape[]
}): Sheet {
  return {
    name: 'Sheet',
    part: 'xl/worksheets/sheet1.xml',
    hidden: false,
    rowCount: 8,
    columnCount: 6,
    columnWidths: new Array<number>(7).fill(96),
    rowHeights: new Array<number>(9).fill(24),
    merges: options.merges ?? [],
    frozen: { rows: 0, columns: 0 },
    hiddenRows: [],
    hiddenColumns: [],
    images: [],
    conditional: options.conditional ?? [],
    charts: [],
    shapes: options.shapes ?? [],
    skippedShapes: 0,
    painted: options.painted ?? new Map(),
    tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: options.cells ?? new Map(),
  }
}

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null

const decodeTile = (element: HTMLElement | null): string =>
  decodeURIComponent(element?.style.backgroundImage ?? '')

describe('pattern fills in the grid', () => {
  it('draws a patterned cell with its foreground and background', () => {
    const cells = new Map([
      [
        cellKey(1, 1),
        { type: 'text' as const, value: 'Pattern', display: 'Pattern', style: 1 },
      ],
    ])
    render(
      <Grid
        sheet={sheetWith({ cells })}
        styles={[DEFAULT_STYLE, patternStyle]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )
    const painted = cell(1, 1)

    expect(getComputedStyle(painted!).backgroundColor).toBe('rgb(0, 0, 255)')
    const tile = decodeTile(painted)
    expect(tile).toContain('data:image/svg+xml')
    expect(tile).toContain('rgb(255, 0, 0)')
    expect(tile).toContain('rgb(0, 0, 255)')
    expect(painted?.textContent).toContain('Pattern')
  })

  it('draws a pattern on a merged or painted cell', () => {
    const cells = new Map([
      [
        cellKey(3, 1),
        { type: 'text' as const, value: 'next', display: 'next', style: 0 },
      ],
    ])
    render(
      <Grid
        sheet={sheetWith({
          cells,
          painted: new Map([[cellKey(1, 1), 1]]),
          merges: [{ r1: 1, c1: 1, r2: 2, c2: 2 }],
        })}
        styles={[DEFAULT_STYLE, patternStyle]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )
    const merge = document.querySelector('[data-testid="merge"]') as HTMLElement | null

    expect(merge).not.toBeNull()
    expect(decodeTile(merge)).toContain('data:image/svg+xml')
    expect(getComputedStyle(merge!).backgroundColor).toBe('rgb(0, 0, 255)')
    expect(cell(3, 1)?.textContent).toContain('next')
  })

  it('draws a pattern fill from a conditional rule in the grid', () => {
    const cells = new Map([
      [
        cellKey(1, 1),
        { type: 'text' as const, value: 'x', display: 'x', style: 0 },
      ],
      [
        cellKey(2, 1),
        { type: 'text' as const, value: 'y', display: 'y', style: 0 },
      ],
    ])
    const rule: ConditionalRule = {
      ranges: [{ r1: 1, c1: 1, r2: 2, c2: 1 }],
      style: { fill: pattern.background, fillPattern: pattern },
      test: { kind: 'text', mode: 'contains', text: 'x' },
    }
    render(
      <Grid
        sheet={sheetWith({ cells, conditional: [rule] })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(decodeTile(cell(1, 1))).toContain('data:image/svg+xml')
    expect(cell(2, 1)?.style.backgroundImage).toBe('')
  })

  it('replaces a patterned base fill when a conditional rule sets a solid fill', () => {
    const cells = new Map([
      [
        cellKey(1, 1),
        { type: 'text' as const, value: 'x', display: 'x', style: 1 },
      ],
    ])
    const rule: ConditionalRule = {
      ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
      style: { fill: 'rgb(0, 255, 0)' },
      test: { kind: 'text', mode: 'contains', text: 'x' },
    }
    render(
      <Grid
        sheet={sheetWith({ cells, conditional: [rule] })}
        styles={[DEFAULT_STYLE, patternStyle]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(cell(1, 1)?.style.backgroundImage ?? '').not.toContain('data:image')
    expect(getComputedStyle(cell(1, 1)!).backgroundColor).toBe('rgb(0, 255, 0)')
  })

  it('draws a patterned cell from a stored bitmap tile', () => {
    const bitmap: FillPattern = {
      kind: 'bitmap',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 0, 255)',
      bitmap: {
        width: 4,
        height: 4,
        rows: ['1000', '0100', '0010', '0001'],
      },
    }
    const cells = new Map([
      [
        cellKey(1, 1),
        { type: 'text' as const, value: 'Bitmap', display: 'Bitmap', style: 1 },
      ],
    ])
    render(
      <Grid
        sheet={sheetWith({ cells })}
        styles={[DEFAULT_STYLE, { ...DEFAULT_STYLE, fill: bitmap.background, fillPattern: bitmap }]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )
    const tile = decodeTile(cell(1, 1))

    expect(tile).toContain('width="4" height="4"')
    expect(tile).toContain('viewBox="0 0 4 4"')
    expect(tile.match(/<rect /g)).toHaveLength(5)
    expect(tile).toContain('rgb(255, 0, 0)')
    expect(tile).toContain('rgb(0, 0, 255)')
  })

  it('draws a patterned shape from a stored bitmap tile', () => {
    const bitmap: FillPattern = {
      kind: 'bitmap',
      foreground: 'rgb(255, 0, 0)',
      background: 'rgb(0, 0, 255)',
      bitmap: {
        width: 4,
        height: 4,
        rows: ['1000', '0100', '0010', '0001'],
      },
    }
    const shape: SheetShape = {
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 192,
      height: 48,
      kind: 'rectangle',
      round: 0,
      fill: bitmap.background,
      fillPattern: bitmap,
      gradient: null,
      line: { color: 'rgb(0, 0, 0)', width: 2 },
      head: false,
      tail: false,
      flipH: false,
      flipV: false,
      rotation: 0,
      text: {
        value: 'Bitmap',
        size: 11,
        bold: false,
        italic: false,
        color: 'rgb(0, 0, 0)',
        align: 'left',
        wrap: false,
      },
      pointer: null,
    }
    render(
      <Grid
        sheet={sheetWith({ shapes: [shape] })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )
    const definition = document.querySelector('[data-testid="shape"] pattern')

    expect(definition?.getAttribute('width')).toBe('4')
    expect(definition?.getAttribute('height')).toBe('4')
    const fills = [...(definition?.querySelectorAll('rect') ?? [])].map((rect) =>
      rect.getAttribute('fill'),
    )
    expect(fills).toHaveLength(5)
    expect(fills).toContain('rgb(255, 0, 0)')
    expect(fills).toContain('rgb(0, 0, 255)')
  })

  it('draws a patterned shape', () => {
    const shape: SheetShape = {
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 192,
      height: 48,
      kind: 'rectangle',
      round: 0,
      fill: pattern.background,
      fillPattern: pattern,
      gradient: null,
      line: { color: 'rgb(0, 0, 0)', width: 2 },
      head: false,
      tail: false,
      flipH: false,
      flipV: false,
      rotation: 0,
      text: {
        value: 'Pattern',
        size: 11,
        bold: false,
        italic: false,
        color: 'rgb(0, 0, 0)',
        align: 'left',
        wrap: false,
      },
      pointer: null,
    }
    render(
      <Grid
        sheet={sheetWith({ shapes: [shape] })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )
    const shapeElement = document.querySelector('[data-testid="shape"]') as SVGSVGElement | null
    const definition = shapeElement?.querySelector('pattern') as SVGPatternElement | null
    const box = [...(shapeElement?.querySelectorAll('rect') ?? [])].find((rect) =>
      rect.getAttribute('fill')?.startsWith('url(#pattern-'),
    )

    expect(shapeElement).not.toBeNull()
    expect(definition).not.toBeNull()
    expect(definition?.getAttribute('width')).toBe('8')
    expect(box).toBeDefined()
    expect(box?.getAttribute('stroke')).toBe('rgb(0, 0, 0)')
    expect(shapeElement?.textContent).toContain('Pattern')
    const backgroundColors = [...(definition?.querySelectorAll('rect') ?? [])].map((rect) =>
      rect.getAttribute('fill'),
    )
    const lineColors = [...(definition?.querySelectorAll('path') ?? [])].map((path) =>
      path.getAttribute('stroke'),
    )
    expect(backgroundColors).toContain('rgb(0, 0, 255)')
    expect(lineColors).toContain('rgb(255, 0, 0)')
  })
})

afterEach(() => {
  cleanup()
})

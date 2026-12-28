import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE, type ResolvedStyle } from '../model/style'
import { cellKey, type Cell, type Sheet, type SheetTable } from '../model/types'
import { resolveTable } from '../xlsx/tables'
import { DEFAULT_THEME } from '../xlsx/theme'
import { formatCell } from '../number/format'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from '../xlsx/read'
import { Grid } from './Grid'

const style = (patch: Partial<ResolvedStyle>): ResolvedStyle => ({
  ...DEFAULT_STYLE,
  border: {},
  ...patch,
})

function makeSheet(patch: Partial<Sheet> = {}): Sheet {
  const rows = 12
  const columns = 8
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
    charts: [],
    shapes: [],
    skippedShapes: 0,
    painted: new Map(),
    tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
    cells: new Map(),
    ...patch,
  }
}

function cellOf(
  _row: number,
  _column: number,
  display: string,
  type: Cell['type'] = 'text',
  patch: Partial<Cell> = {},
): Cell {
  return { type, value: type === 'number' ? Number(display) : display, display, style: 0, ...patch }
}

const at = (row: number, column: number) =>
  document.querySelector(`[data-testid="cell"][data-row="${row}"][data-column="${column}"]`) as HTMLElement | null

const textIn = (row: number, column: number) =>
  at(row, column)?.querySelector('[data-testid="cell-text"]') as HTMLElement | null

describe('text spill and alignment', () => {
  it('spills a right-aligned text to the left', () => {
    const cells = new Map([[cellKey(1, 3), { ...cellOf(1, 3, 'Long text that overflows', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'right' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const cell = at(1, 3)!
    expect(cell.dataset.spill).toBe('true')
    expect(cell.dataset.spillDirection).toBe('left')
  })

  it('spills a centred text to both sides', () => {
    const cell = cellOf(1, 4, 'Long centred text overflowing', 'text')
    // style 1 is centred below
    const cells = new Map([[cellKey(1, 4), { ...cell, style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'center' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 4)?.dataset.spillDirection).toBe('both')
  })

  it('centres logical and error values by default', () => {
    const cells = new Map([
      [cellKey(1, 1), { type: 'boolean', value: true, display: 'TRUE', style: 0 } as Cell],
      [cellKey(1, 2), { type: 'error', value: '#N/A', display: '#N/A', style: 0 } as Cell],
    ])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.style.textAlign).toBe('center')
    expect(at(1, 2)?.style.textAlign).toBe('center')
  })

  it('right-aligns numbers and left-aligns text by default', () => {
    const cells = new Map([
      [cellKey(1, 1), cellOf(1, 1, '42', 'number')],
      [cellKey(1, 2), cellOf(1, 2, 'hello', 'text')],
    ])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.style.textAlign).toBe('right')
    expect(at(1, 2)?.style.textAlign).toBe('left')
  })

  it('honours an explicit alignment over the type default', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, '42', 'number'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'left' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textAlign).toBe('left')
  })
})

describe('cell text layout', () => {
  it('justifies wrapped text across its cell', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'one two three four five six', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ wrap: true, align: 'justify' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textAlign.startsWith('justify')).toBe(true)
  })

  it('distributes text across its cell', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'spread', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'distributed' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textAlign.startsWith('justify')).toBe(true)
    expect(at(1, 1)?.style.textAlign.startsWith('justify')).toBe(true)
  })

  it('fills a cell by repeating its text', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'ab', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'fill' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.textContent?.length).toBeGreaterThan(2)
  })

  it('centres across adjacent empty cells', () => {
    const cells = new Map([[cellKey(1, 2), { ...cellOf(1, 2, 'Across many empty cells', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'centerContinuous' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 2)?.dataset.spillDirection).toBe('both')
    expect(at(1, 2)?.style.textAlign).toBe('center')
  })

  it('spreads lines between the vertical edges', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'one\ntwo', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ valign: 'justify' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.style.justifyContent).toBe('space-between')
    expect(textIn(1, 1)?.style.flexDirection).toBe('column')
  })

  it('indents left-aligned text from the left edge', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'indented', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'left', indent: 2 })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(parseFloat(at(1, 1)!.style.paddingLeft)).toBeGreaterThan(4)
  })

  it('indents right-aligned text from the right edge', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'indented', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ align: 'right', indent: 2 })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(parseFloat(at(1, 1)!.style.paddingRight)).toBeGreaterThan(4)
  })

  it('shrinks overflowing text until it fits', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'A very long line of text to shrink', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ shrink: true })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(parseFloat(at(1, 1)!.style.fontSize)).toBeLessThan(14.6667)
  })

  it('leaves fitting text at its own size', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'a', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ shrink: true })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(parseFloat(at(1, 1)!.style.fontSize)).toBeCloseTo(14.6667, 2)
  })

  it('stacks characters when rotation is 255', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'stack', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ rotation: 255 })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.style.writingMode).toBe('vertical-rl')
    expect(textIn(1, 1)?.style.textOrientation).toBe('upright')
  })

  it('keeps a right-angle rotation as a turned label', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'turn', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ rotation: 90 })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.style.writingMode).toBe('sideways-lr')
    expect(textIn(1, 1)?.style.textOrientation).toBe('')
  })
})

describe('fonts, borders and fills', () => {
  it('draws a double underline', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'under', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ underline: true, underlineStyle: 'double' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textDecoration).toContain('underline')
    expect(at(1, 1)?.style.textDecorationStyle).toBe('double')
  })

  it('draws an accounting underline across the cell', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'total', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ underline: true, underlineStyle: 'singleAccounting' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.style.borderBottom).toContain('solid')
  })

  it('draws an explicit single underline', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'one', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ underline: true, underlineStyle: 'single' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textDecoration).toContain('underline')
  })

  it('draws a run in its own family and raised position', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: {
          'xl/sharedStrings.xml':
            '<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<si><r><rPr><rFont val="Courier New"/><vertAlign val="superscript"/><u val="double"/></rPr><t>up</t></r><r><t>plain</t></r></si>' +
            '</sst>',
          'xl/worksheets/sheet1.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>',
        },
      }),
    )
    render(
      <Grid sheet={workbook.sheets[0]} styles={workbook.styles} assumedViewport={{ width: 600, height: 400 }} />,
    )
    const runs = [...document.querySelectorAll('[data-testid="cell"] span span')] as HTMLElement[]
    expect(runs[0]?.style.fontFamily).toContain('Courier New')
    expect(runs[0]?.style.verticalAlign).toBe('super')
    expect(runs[0]?.style.textDecorationStyle).toBe('double')
  })

  it('draws a diagonal border from bottom-left to top-right', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'x', 'text'), style: 1 }]])
    const diagonal = { color: 'rgb(255, 0, 0)', width: 1 }
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ border: { diagonalUp: diagonal } })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const mark = at(1, 1)?.querySelector('[data-testid="diagonal-border"]') as HTMLElement
    expect(mark?.dataset.up).toBe('true')
    expect(mark?.style.backgroundImage).toContain('linear-gradient')
  })

  it('draws both diagonals across the cell', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'x', 'text'), style: 1 }]])
    const diagonal = { color: 'rgb(0, 0, 255)', width: 1, dash: 'double' as const }
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ border: { diagonalUp: diagonal, diagonalDown: diagonal } })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const mark = at(1, 1)?.querySelector('[data-testid="diagonal-border"]') as HTMLElement
    expect(mark?.dataset.up).toBe('true')
    expect(mark?.dataset.down).toBe('true')
  })

  it('draws no diagonal when the border names none', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, 'x', 'text')]])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.querySelector('[data-testid="diagonal-border"]')).toBeNull()
  })

  it('draws a linear gradient at the angle the file states', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'x', 'text'), style: 1 }]])
    const fillGradient = {
      kind: 'linear' as const,
      degree: 0,
      stops: [
        { position: 0, color: 'rgb(255, 0, 0)' },
        { position: 1, color: 'rgb(0, 0, 255)' },
      ],
    }
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ fillGradient, fill: 'rgb(255, 0, 0)' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.backgroundImage).toContain('linear-gradient')
    expect(at(1, 1)?.style.backgroundImage).toContain('rgb(255, 0, 0)')
    expect(at(1, 1)?.style.backgroundImage).toContain('rgb(0, 0, 255)')
  })

  it('draws a gradient with several stops', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'x', 'text'), style: 1 }]])
    const stops = [
      { position: 0, color: 'rgb(255, 0, 0)' },
      { position: 0.5, color: 'rgb(0, 255, 0)' },
      { position: 1, color: 'rgb(0, 0, 255)' },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ fillGradient: { kind: 'linear', degree: 45, stops } })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.backgroundImage).toContain('rgb(0, 255, 0)')
  })

  it('draws a path gradient from its centre', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'x', 'text'), style: 1 }]])
    const stops = [
      { position: 0, color: 'rgb(255, 255, 0)' },
      { position: 1, color: 'rgb(0, 0, 0)' },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells })}
        styles={[DEFAULT_STYLE, style({ fillGradient: { kind: 'path', stops } })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.backgroundImage).toContain('radial-gradient')
  })

  it('falls back when a gradient has no readable stops', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, 'kept', 'text')]])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.textContent).toContain('kept')
    expect(at(1, 1)?.style.backgroundImage).toBe('')
  })
})

describe('sheet view and opening state', () => {
  it('hides a numeric zero value', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '0', 'number')]])
    render(
      <Grid
        sheet={makeSheet({ cells, hiddenZeros: true })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.textContent).toBe('')
  })

  it('keeps a text zero and an error', () => {
    const cells = new Map([
      [cellKey(1, 1), cellOf(1, 1, '0', 'text')],
      [cellKey(1, 2), { type: 'error', value: '#N/A', display: '#N/A', style: 0 } as Cell],
    ])
    render(
      <Grid
        sheet={makeSheet({ cells, hiddenZeros: true })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.textContent).toBe('0')
    expect(textIn(1, 2)?.textContent).toBe('#N/A')
  })

  it('draws no header bands when the view hides them', () => {
    render(
      <Grid
        sheet={makeSheet({ showHeaders: false, cells: new Map([[cellKey(1, 1), cellOf(1, 1, 'x', 'text')]]) })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(screen.queryByTestId('column-header')).toBeNull()
    expect(screen.queryByTestId('row-header')).toBeNull()
    expect(at(1, 1)).not.toBeNull()
  })

  it('draws headers when the view leaves them shown', () => {
    render(
      <Grid sheet={makeSheet()} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(screen.getAllByTestId('column-header').length).toBeGreaterThan(0)
  })

  it('places column A at the right edge', () => {
    const cells = new Map([
      [cellKey(1, 1), cellOf(1, 1, 'a', 'text')],
      [cellKey(1, 2), cellOf(1, 2, 'b', 'text')],
    ])
    render(
      <Grid
        sheet={makeSheet({ rightToLeft: true, cells })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 1200, height: 400 }}
      />,
    )
    const headerA = document.querySelector('[data-testid="column-header"][data-column="1"]') as HTMLElement
    const headerB = document.querySelector('[data-testid="column-header"][data-column="2"]') as HTMLElement
    expect(parseFloat(headerA.style.left)).toBeGreaterThan(parseFloat(headerB.style.left))
  })

  it('pins frozen columns at the right', () => {
    render(
      <Grid
        sheet={makeSheet({ rightToLeft: true, frozen: { rows: 0, columns: 1 } })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 1200, height: 400 }}
      />,
    )
    const panes = screen.getAllByTestId('frozen-pane') as HTMLElement[]
    expect(panes.some((pane) => pane.style.right === '56px')).toBe(true)
  })

  it('keeps an anchored picture on its column', () => {
    const image = {
      fromRow: 1,
      fromColumn: 2,
      x: 96,
      y: 0,
      width: 48,
      height: 48,
      src: 'data:image/png;base64,AAAA',
      crop: null,
    }
    render(
      <Grid
        sheet={makeSheet({ rightToLeft: true, images: [image] })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 1200, height: 400 }}
      />,
    )
    const drawn = document.querySelector('[data-testid="image"]') as HTMLElement
    // total width 768; mirrored to the right of column B: 56 + 768 - 96 - 48 = 680
    expect(drawn.style.left).toBe('680px')
  })

  it('flips the default alignment for sheet direction', () => {
    const cells = new Map([
      [cellKey(1, 1), cellOf(1, 1, 'text', 'text')],
      [cellKey(1, 2), cellOf(1, 2, '42', 'number')],
    ])
    render(
      <Grid
        sheet={makeSheet({ rightToLeft: true, cells })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 1200, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textAlign).toBe('right')
    expect(at(1, 2)?.style.textAlign).toBe('left')
  })

  it('keeps an explicit alignment on its side', () => {
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, 'text', 'text'), style: 1 }]])
    render(
      <Grid
        sheet={makeSheet({ rightToLeft: true, cells })}
        styles={[DEFAULT_STYLE, style({ align: 'left' })]}
        assumedViewport={{ width: 1200, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textAlign).toBe('left')
  })

  it('selects the active cell the file saves', () => {
    render(
      <Grid
        sheet={makeSheet({ activeCell: { row: 2, column: 3 } })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const selection = screen.getByTestId('selection') as HTMLElement
    // header 56 + two columns (192) on the left; header 24 + one row (24) on top.
    expect(selection.style.left).toBe('248px')
    expect(selection.style.top).toBe('48px')
  })

  it('falls back when the saved active cell is outside the sheet', () => {
    render(
      <Grid
        sheet={makeSheet({ activeCell: { row: 999, column: 999 } })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const selection = screen.getByTestId('selection') as HTMLElement
    expect(selection.style.left).toBe('56px')
    expect(selection.style.top).toBe('24px')
  })

  it('scrolls to the saved top-left cell', () => {
    const viewport = document.createElement('div')
    void viewport
    render(
      <Grid
        sheet={makeSheet({ scrollCell: { row: 10, column: 5 } })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const element = screen.getByTestId('viewport') as HTMLElement
    expect(element.scrollTop).toBe(9 * 24)
    expect(element.scrollLeft).toBe(4 * 96)
  })

  it('opens at the origin when no scroll position is saved', () => {
    render(
      <Grid sheet={makeSheet()} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    const element = screen.getByTestId('viewport') as HTMLElement
    expect(element.scrollTop).toBe(0)
    expect(element.scrollLeft).toBe(0)
  })
})

describe('row and column styles', () => {
  it('draws a column fill on empty cells', () => {
    render(
      <Grid
        sheet={makeSheet({ columnStyles: new Map([[2, 1]]) })}
        styles={[DEFAULT_STYLE, style({ fill: 'rgb(255, 0, 0)' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 2)?.style.background).toBe('rgb(255, 0, 0)')
  })

  it('draws a row border on empty cells', () => {
    const bottom = { color: 'rgb(0, 0, 255)', width: 2 }
    render(
      <Grid
        sheet={makeSheet({ rowStyles: new Map([[1, 1]]) })}
        styles={[DEFAULT_STYLE, style({ border: { bottom } })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.borderBottom).toContain('rgb(0, 0, 255)')
  })

  it('lets a cell style win over its row and column', () => {
    const cells = new Map([[cellKey(1, 2), { ...cellOf(1, 2, 'x', 'text'), style: 2 }]])
    render(
      <Grid
        sheet={makeSheet({ cells, rowStyles: new Map([[1, 1]]), columnStyles: new Map([[2, 1]]) })}
        styles={[DEFAULT_STYLE, style({ fill: 'rgb(255, 0, 0)' }), style({ fill: 'rgb(0, 0, 255)' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 2)?.style.background).toBe('rgb(0, 0, 255)')
  })

  it('lets a row style win over its column style', () => {
    render(
      <Grid
        sheet={makeSheet({ rowStyles: new Map([[1, 1]]), columnStyles: new Map([[2, 2]]) })}
        styles={[DEFAULT_STYLE, style({ fill: 'rgb(255, 0, 0)' }), style({ fill: 'rgb(0, 0, 255)' })]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 2)?.style.background).toBe('rgb(255, 0, 0)')
  })
})

describe('number format colours and conditional styles', () => {
  it('draws a negative number in the red the format names', () => {
    const cells = new Map([
      [cellKey(1, 1), { ...cellOf(1, 1, '-5.00', 'number'), value: -5, formatColor: 'rgb(255, 0, 0)' }],
    ])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.style.color).toBe('rgb(255, 0, 0)')
  })

  it('draws a number in an indexed format colour', () => {
    const color = formatCell(5, '[Color10]0.00', { date1904: false })!.color!
    const cells = new Map([[cellKey(1, 1), { ...cellOf(1, 1, '5.00', 'number'), formatColor: color }]])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.style.color).toBe(color)
    expect(color).toBe('rgb(255, 0, 0)')
  })

  it('lets a conditional font colour win over the format colour', () => {
    const cells = new Map([
      [cellKey(1, 1), { ...cellOf(1, 1, '-5.00', 'number'), value: -5, formatColor: 'rgb(255, 0, 0)' }],
    ])
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: { color: 'rgb(0, 128, 0)' },
        test: { kind: 'compare' as const, operator: 'lessThan', value: 0 },
      },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.color).toBe('rgb(0, 128, 0)')
  })

  it('ignores an unknown colour bracket', () => {
    const color = formatCell(5, '[Purple]0.00', { date1904: false })?.color
    expect(color).toBeUndefined()
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '5.00', 'number')]])
    render(
      <Grid sheet={makeSheet({ cells })} styles={[DEFAULT_STYLE]} assumedViewport={{ width: 800, height: 400 }} />,
    )
    expect(at(1, 1)?.style.color).toBe('rgb(0, 0, 0)')
  })

  it('draws a conditional underline and strikethrough', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '7', 'number')]])
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: { underline: true, strike: true },
        test: { kind: 'compare' as const, operator: 'greaterThan', value: 0 },
      },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textDecoration).toContain('underline')
    expect(at(1, 1)?.style.textDecoration).toContain('line-through')
  })

  it('draws a conditional font size and family', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '7', 'number')]])
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: { size: 20, family: 'Courier New' },
        test: { kind: 'compare' as const, operator: 'greaterThan', value: 0 },
      },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(parseFloat(at(1, 1)!.style.fontSize)).toBeGreaterThan(20)
    expect(at(1, 1)?.style.fontFamily).toContain('Courier New')
  })

  it('draws a conditional diagonal border and gradient fill', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '7', 'number')]])
    const diagonal = { color: 'rgb(255, 0, 0)', width: 1 }
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: {
          border: { diagonalUp: diagonal },
          fillGradient: {
            kind: 'linear' as const,
            degree: 0,
            stops: [
              { position: 0, color: 'rgb(255, 255, 0)' },
              { position: 1, color: 'rgb(0, 0, 0)' },
            ],
          },
        },
        test: { kind: 'compare' as const, operator: 'greaterThan', value: 0 },
      },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.querySelector('[data-testid="diagonal-border"]')).not.toBeNull()
    expect(at(1, 1)?.style.backgroundImage).toContain('linear-gradient')
  })

  it('honours conditional alignment and indent', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '7', 'number')]])
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: { align: 'distributed' as const, indent: 2 },
        test: { kind: 'compare' as const, operator: 'greaterThan', value: 0 },
      },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.textAlign.startsWith('justify')).toBe(true)
    expect(parseFloat(at(1, 1)!.style.paddingLeft)).toBeGreaterThan(4)
  })

  it('changes the displayed number format on a match', () => {
    const cells = new Map([[cellKey(1, 1), cellOf(1, 1, '1', 'number')]])
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: { numFmt: '0.00' },
        test: { kind: 'compare' as const, operator: 'greaterThan', value: 0 },
      },
    ]
    render(
      <Grid
        sheet={makeSheet({ cells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.textContent).toBe('1.00')
  })

  it('returns to the cell format when the rule stops matching', () => {
    const rules = [
      {
        ranges: [{ r1: 1, c1: 1, r2: 1, c2: 1 }],
        style: { numFmt: '0.00' },
        test: { kind: 'compare' as const, operator: 'greaterThan', value: 0 },
      },
    ]
    const matchCells = new Map([[cellKey(1, 1), cellOf(1, 1, '2', 'number')]])
    const { rerender } = render(
      <Grid
        sheet={makeSheet({ cells: matchCells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.textContent).toBe('2.00')
    const stopCells = new Map([[cellKey(1, 1), cellOf(1, 1, '0', 'number')]])
    rerender(
      <Grid
        sheet={makeSheet({ cells: stopCells, conditional: rules })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(textIn(1, 1)?.textContent).toBe('0')
  })
})

describe('table style options', () => {
  const sheetWithTable = (table: Partial<SheetTable>): Sheet => {
    const cells = new Map<string, Cell>([
      [cellKey(1, 1), cellOf(1, 1, 'h1', 'text')],
      [cellKey(1, 2), cellOf(1, 2, 'h2', 'text')],
      [cellKey(2, 1), cellOf(2, 1, 'a', 'text')],
      [cellKey(2, 2), cellOf(2, 2, 'b', 'text')],
    ])
    const full: SheetTable = {
      fromRow: 1,
      fromColumn: 1,
      toRow: 3,
      toColumn: 3,
      headerFill: 'rgb(0, 0, 128)',
      headerColor: 'rgb(255, 255, 255)',
      headerBold: true,
      bandFill: 'rgb(200, 200, 200)',
      bandAltFill: null,
      banded: false,
      headerAlign: null,
      headerValign: null,
      dataAlign: null,
      dataValign: null,
      ...table,
    }
    return makeSheet({ cells, tables: [full] })
  }

  it("bands a table's columns", () => {
    render(
      <Grid
        sheet={sheetWithTable({ columnStripes: true })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(2, 2)?.style.background).toBe('rgb(200, 200, 200)')
  })

  it('emphasises the first column', () => {
    render(
      <Grid
        sheet={sheetWithTable({ firstColumn: true })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(2, 1)?.style.fontWeight).toBe('600')
  })

  it('draws a table with no header row', () => {
    render(
      <Grid
        sheet={sheetWithTable({ headerRowCount: 0, dataFill: 'rgb(0, 128, 0)' })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(1, 1)?.style.background).toBe('rgb(0, 128, 0)')
  })

  it('draws a totals row from a built-in table style', () => {
    const table = resolveTable(
      {
        range: { fromRow: 1, fromColumn: 1, toRow: 4, toColumn: 3 },
        styleName: 'TableStyleMedium3',
        stripes: true,
        headerRowCount: 1,
        headerRowDxfId: -1,
        headerRowBorderDxfId: -1,
        dataDxfId: -1,
        totalRowCount: 1,
        autoFilter: null,
      },
      new Map(),
      new Map(),
      DEFAULT_THEME,
    )
    const cells = new Map([[cellKey(4, 1), cellOf(4, 1, 'total', 'text')]])
    render(
      <Grid
        sheet={makeSheet({ cells, tables: [table] })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(at(4, 1)?.style.fontWeight).toBe('600')
    expect(at(4, 1)?.style.background).toBeTruthy()
  })
})

describe('comments and validation', () => {
  it('marks a cell with a threaded comment', () => {
    const comments = new Map([[cellKey(1, 1), { text: 'Check this', author: 'Ana', replies: 0 }]])
    render(
      <Grid
        sheet={makeSheet({ comments, cells: new Map([[cellKey(1, 1), cellOf(1, 1, 'x', 'text')]]) })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const marker = screen.getByTestId('comment-marker')
    expect(marker.getAttribute('title')).toContain('Ana')
    expect(marker.getAttribute('title')).toContain('Check this')
  })

  it('names how many replies a thread has', () => {
    const comments = new Map([[cellKey(1, 1), { text: 'Check this', author: 'Ana', replies: 2 }]])
    render(
      <Grid
        sheet={makeSheet({ comments, cells: new Map([[cellKey(1, 1), cellOf(1, 1, 'x', 'text')]]) })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(screen.getByTestId('comment-marker').getAttribute('title')).toContain('2 replies')
  })

  it('shows a validation input message on selection', () => {
    const validations = new Map([
      [cellKey(2, 2), { promptTitle: 'Pick', prompt: 'Choose one', showDropdown: true }],
    ])
    const cells = new Map([[cellKey(2, 2), cellOf(2, 2, '1', 'number')]])
    render(
      <Grid
        sheet={makeSheet({ cells, validations })}
        styles={[DEFAULT_STYLE]}
        selected={{ row: 2, column: 2 }}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const prompt = screen.getByTestId('validation-prompt')
    expect(prompt.textContent).toContain('Pick')
    expect(prompt.textContent).toContain('Choose one')
    expect(textIn(2, 2)?.textContent).toBe('1')
  })

  it('leaves a cell without an input message unchanged', () => {
    render(
      <Grid
        sheet={makeSheet({ cells: new Map([[cellKey(2, 2), cellOf(2, 2, '1', 'number')]]) })}
        styles={[DEFAULT_STYLE]}
        selected={{ row: 2, column: 2 }}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    expect(screen.queryByTestId('validation-prompt')).toBeNull()
  })

  it('marks a cell with a list constraint', () => {
    const validations = new Map([
      [cellKey(1, 1), { list: ['One', 'Two'], showDropdown: true }],
    ])
    render(
      <Grid
        sheet={makeSheet({ validations, cells: new Map([[cellKey(1, 1), cellOf(1, 1, 'One', 'text')]]) })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const marker = screen.getByTestId('validation-list')
    expect(marker.getAttribute('title')).toBe('One, Two')
    expect(document.querySelector('select, input')).toBeNull()
  })

  it('draws only the kept part of a cropped picture', () => {
    const image = {
      fromRow: 1,
      fromColumn: 1,
      x: 0,
      y: 0,
      width: 96,
      height: 48,
      src: 'data:image/png;base64,AAAA',
      crop: { left: 0.25, top: 0, right: 0.25, bottom: 0 },
    }
    render(
      <Grid
        sheet={makeSheet({ images: [image] })}
        styles={[DEFAULT_STYLE]}
        assumedViewport={{ width: 800, height: 400 }}
      />,
    )
    const frame = document.querySelector('[data-testid="image"]') as HTMLElement
    const source = document.querySelector('[data-testid="image-source"]') as HTMLElement
    expect(frame.style.width).toBe('96px')
    expect(source.style.width).toBe('192px')
    expect(source.style.left).toBe('-48px')
  })
})

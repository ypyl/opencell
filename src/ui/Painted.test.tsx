import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_STYLE, type ResolvedStyle } from '../model/style'
import { cellKey, type Sheet } from '../model/types'
import { buildWorkbook } from '../test/workbook-builder'
import { Grid } from './Grid'
import { readXlsx } from '../xlsx/read'

const styles = [
  DEFAULT_STYLE,
  { ...DEFAULT_STYLE, fill: 'rgb(192, 192, 192)' } as ResolvedStyle,
]

const sheetWith = (painted: Map<string, number>, cells = new Map<string, never>()): Sheet => ({
  name: 'Sheet',
  part: 'xl/worksheets/sheet1.xml',
  hidden: false,
  rowCount: 8,
  columnCount: 6,
  columnWidths: new Array<number>(7).fill(96),
  rowHeights: new Array<number>(9).fill(24),
  merges: [],
  frozen: { rows: 0, columns: 0 },
  hiddenRows: [],
  hiddenColumns: [],
  images: [],
  conditional: [],
  charts: [],
  shapes: [],
  skippedShapes: 0,
  painted,
  tables: [],
    tabColor: null,
    protected: false,
    gridlines: true,
    zoom: 1,
  cells: cells as Sheet['cells'],
})

const background = (row: number, column: number) => {
  const cell = document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null
  return cell ? getComputedStyle(cell).backgroundColor : null
}

describe('a cell the file paints and leaves empty', () => {
  it('is read for its style and holds no value', async () => {
    const workbook = await readXlsx(
      buildWorkbook([
        {
          name: 'S',
          rows: '<row r="1"><c r="A1" s="1"/><c r="B1"><v>2</v></c></row>',
        },
      ], {
        parts: {
          'xl/styles.xml':
            '<?xml version="1.0"?>' +
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
            '<fills count="2"><fill><patternFill patternType="none"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FFC0C0C0"/></patternFill></fill></fills>' +
            '<borders count="1"><border/></borders>' +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
            '<xf numFmtId="0" fontId="0" fillId="1" borderId="0" applyFill="1"/></cellXfs>' +
            '</styleSheet>',
        },
      }),
    )
    const sheet = workbook.sheets[0]

    const style = sheet.painted.get(cellKey(1, 1))
    expect(workbook.styles[style ?? 0]?.fill).toBe('rgb(192, 192, 192)')
    expect(sheet.cells.has(cellKey(1, 1))).toBe(false)
    expect(sheet.cells.get(cellKey(1, 2))?.display).toBe('2')
  })

  it('paints the fill the file gives it', () => {
    render(
      <Grid
        sheet={sheetWith(new Map([[cellKey(1, 1), 1]]))}
        styles={styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(background(1, 1)).toBe('rgb(192, 192, 192)')
    expect(background(1, 2)).toBe('rgba(0, 0, 0, 0)')
  })

  it('keeps a painted fill on a merged range', () => {
    const sheet = sheetWith(new Map([[cellKey(1, 1), 1]]))
    sheet.merges = [{ r1: 1, c1: 1, r2: 2, c2: 2 }]
    render(<Grid sheet={sheet} styles={styles} assumedViewport={{ width: 600, height: 400 }} />)

    const merge = document.querySelector('[data-testid="merge"]') as HTMLElement | null
    expect(merge).not.toBeNull()
    expect(getComputedStyle(merge!).backgroundColor).toBe('rgb(192, 192, 192)')
  })

  it('does not block long text from running over it', () => {
    const cells = new Map([
      [cellKey(1, 1), { type: 'text' as const, value: 'wide', display: 'wide', style: 0 }],
    ])

    render(
      <Grid
        sheet={sheetWith(new Map([[cellKey(1, 2), 1]]), cells as Map<string, never>)}
        styles={styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const first = document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]')
    expect(first?.getAttribute('data-spill')).toBe('true')
  })
})

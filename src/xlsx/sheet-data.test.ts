import { describe, expect, it } from 'vitest'
import { forceYieldClock } from '../test/clock'
import {
  scanSheetData,
  splitSheetData,
  type ScannedCell,
  type ScannedRow,
} from './sheet-data'

describe('the sheet data scanner', () => {
  it('splits the metadata shell from the row data range', () => {
    const text =
      '<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData><pageMargins/></worksheet>'

    const range = splitSheetData(text)

    expect(range.metadata).toContain('<sheetData/>')
    expect(range.metadata).not.toContain('<row')
    expect(range.metadata).toContain('<pageMargins/>')
    expect(text.slice(range.dataStart, range.dataEnd)).toBe(
      '<row r="1"><c r="A1"><v>1</v></c></row>',
    )
  })

  it('keeps an empty range for a worksheet with no rows', () => {
    const range = splitSheetData('<worksheet><sheetData/></worksheet>')

    expect(range.matched).toBe(true)
    expect(range.dataStart).toBe(0)
    expect(range.dataEnd).toBe(0)
  })

  it('finds sheet data whose open tag holds a greater-than sign in an attribute', () => {
    const text =
      '<?xml version="1.0"?><worksheet><sheetData note="1>2">' +
      '<row r="1"><c r="A1"><v>1</v></c></row>' +
      '</sheetData><pageMargins/></worksheet>'

    const range = splitSheetData(text)

    expect(range.matched).toBe(true)
    expect(text.slice(range.dataStart, range.dataEnd)).toBe(
      '<row r="1"><c r="A1"><v>1</v></c></row>',
    )
    expect(range.metadata).toContain('<sheetData/>')
    expect(range.metadata).toContain('<pageMargins/>')
  })

  it('reports an unmatched range when the worksheet has no sheet data', () => {
    const range = splitSheetData('<worksheet><row r="1"/></worksheet>')

    expect(range.matched).toBe(false)
  })

  it('scans row attributes, cell values, inline strings, formulas and styled empty cells', async () => {
    const text =
      '<?xml version="1.0"?><worksheet><sheetData>' +
      '<row r="2" hidden="1" ht="30">' +
      '<c r="A2" t="s" s="1"><v>0</v></c>' +
      '<c r="B2" s="2"/>' +
      '<c r="C2" t="inlineStr"><is><t>a &amp; b</t></is></c>' +
      '<c r="D2"><f>1+1</f><v>2</v></c>' +
      '<c r="E2"><v>&#65;</v></c>' +
      '</row>' +
      '<row/>' +
      '</sheetData><pageMargins/></worksheet>'

    const range = splitSheetData(text)
    const rows: ScannedRow[] = []
    const cells: ScannedCell[] = []
    await scanSheetData(
      text,
      range.dataStart,
      range.dataEnd,
      (row) => {
        rows.push(row)
      },
      (cell) => {
        cells.push(cell)
      },
    )

    expect(rows).toEqual([
      { number: '2', hidden: '1', height: '30' },
      { number: null, hidden: null, height: null },
    ])
    expect(cells).toHaveLength(5)
    expect(cells[0]).toMatchObject({
      reference: 'A2',
      type: 's',
      style: '1',
      hasValue: true,
      value: '0',
      formula: false,
      childCount: 1,
    })
    expect(cells[1]).toMatchObject({
      reference: 'B2',
      style: '2',
      hasValue: false,
      childCount: 0,
    })
    expect(cells[2]).toMatchObject({
      reference: 'C2',
      type: 'inlineStr',
      inline: '<t>a &amp; b</t>',
    })
    expect(cells[3]).toMatchObject({
      reference: 'D2',
      formula: true,
      value: '2',
      childCount: 2,
    })
    expect(cells[4].value).toBe('A')
  })

  it('refuses unclosed row or cell markup as not valid XML', async () => {
    const unclosedRow = '<row r="1"><c r="A1"><v>1</v></c>'
    await expect(
      scanSheetData(unclosedRow, 0, unclosedRow.length, () => {}, () => {}),
    ).rejects.toThrow(/not valid XML/)

    const unclosedCell = '<row r="1"><c r="A1"><v>1</v></row>'
    await expect(
      scanSheetData(unclosedCell, 0, unclosedCell.length, () => {}, () => {}),
    ).rejects.toThrow(/not valid XML/)
  })

  it('yields while scanning and decoding a huge inline cell', async () => {
    const raw = 'a &amp; b '.repeat(20_000)
    const text = `<row r="1"><c r="A1" t="inlineStr"><is><t>${raw}</t></is></c></row>`
    let ticks = 0
    let ticksAtCell = -1
    let inline: string | null = null
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      await scanSheetData(
        text,
        0,
        text.length,
        () => {},
        (cell) => {
          ticksAtCell = ticks
          inline = cell.inline
        },
      )
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(inline).toBe(`<t>${raw}</t>`)
    expect(ticksAtCell).toBeGreaterThan(0)
  })

  it('yields while decoding a huge cell value with entities', async () => {
    const raw = 'row &amp; column '.repeat(20_000)
    const text = `<row r="1"><c r="A1"><v>${raw}</v></c></row>`
    let ticks = 0
    let ticksAtCell = -1
    let value = ''
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      await scanSheetData(
        text,
        0,
        text.length,
        () => {},
        (cell) => {
          ticksAtCell = ticks
          value = cell.value
        },
      )
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(value).toBe('row & column '.repeat(20_000))
    expect(ticksAtCell).toBeGreaterThan(0)
  })

  it('stops scanning a huge cell when the signal aborts', async () => {
    const text = `<row r="1"><c r="A1" t="inlineStr"><is><t>${'x'.repeat(100_000)}</t></is></c></row>`
    const controller = new AbortController()
    const restore = forceYieldClock()
    const timer = setTimeout(() => controller.abort(), 0)
    try {
      await expect(
        scanSheetData(text, 0, text.length, () => {}, () => {}, { signal: controller.signal }),
      ).rejects.toMatchObject({ name: 'AbortError' })
    } finally {
      clearTimeout(timer)
      restore()
    }
  })

  it('stops a scan whose signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const text = '<row r="1"><c r="A1"><v>1</v></c></row>'

    await expect(
      scanSheetData(
        text,
        0,
        text.length,
        () => {},
        () => {},
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })
})

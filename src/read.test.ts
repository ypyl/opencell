import { describe, expect, it } from 'vitest'
import { buildWorkbook } from './test/workbook-builder'
import { buildXls, sstHeader, sstText } from './test/xls-builder'
import { LABELSST, NUMBER, double, record, u16 } from './test/biff-builder'
import { forceYieldClock } from './test/clock'
import { readWorkbook } from './read'
import { cellKey } from './model/types'

const largeLegacy = () =>
  buildXls([
    {
      name: 'Large',
      records: Array.from({ length: 1000 }, (_, index) =>
        record(NUMBER, [
          ...u16(Math.floor(index / 200)),
          ...u16(index % 200),
          0,
          0,
          ...double(index),
        ]),
      ),
    },
  ])

const largeHtml = () => {
  const rows: string[] = []
  for (let row = 0; row < 100; row += 1) {
    const cells = Array.from({ length: 10 }, (_, column) => `<td>${row}-${column}</td>`).join('')
    rows.push(`<tr>${cells}</tr>`)
  }
  return new TextEncoder().encode(`<html><body><table>${rows.join('')}</table></body></html>`)
}

const LARGE_LEGACY = largeLegacy()
const LARGE_HTML = largeHtml()

describe('choosing a reader', () => {
  it('reads a zip as the modern format', async () => {
    const workbook = await readWorkbook(
      buildWorkbook([{ name: 'Modern', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }]),
    )

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Modern'])
  })

  it('reads a compound file as the legacy format', async () => {
    const workbook = await readWorkbook(
      buildXls(
        [
          {
            name: 'Legacy',
            records: [record(LABELSST, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])],
          },
        ],
        { sst: [[...sstHeader(1), ...sstText('old')]] },
      ),
    )

    expect(workbook.sheets.map((sheet) => sheet.name)).toEqual(['Legacy'])
  })

  it('reads an HTML table export as a workbook', async () => {
    const html = new TextEncoder().encode(
      '<html><body><table><tr><td>opened</td></tr></table></body></html>',
    )

    const workbook = await readWorkbook(html)
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('opened')
  })

  it('refuses a text file that is not a workbook', async () => {
    await expect(readWorkbook(new TextEncoder().encode('id,name\n1,2\n'))).rejects.toThrow(
      /not a workbook/,
    )
  })
})

describe('opening a large workbook cooperatively', () => {
  it('keeps the page interactive while a legacy workbook opens', async () => {
    let ticks = 0
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      const workbook = await readWorkbook(LARGE_LEGACY)
      expect(workbook.sheets[0].cells.size).toBe(1000)
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(ticks).toBeGreaterThan(0)
  })

  it('stops reading a legacy workbook when its signal aborts', async () => {
    const controller = new AbortController()
    const restore = forceYieldClock()
    const timer = setTimeout(() => controller.abort(), 0)
    try {
      await expect(
        readWorkbook(LARGE_LEGACY, { signal: controller.signal }),
      ).rejects.toMatchObject({ name: 'AbortError' })
    } finally {
      clearTimeout(timer)
      restore()
    }
  })

  it('keeps the page interactive while an HTML export opens', async () => {
    let ticks = 0
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      const workbook = await readWorkbook(LARGE_HTML)
      expect(workbook.sheets[0].cells.size).toBe(1000)
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(ticks).toBeGreaterThan(0)
  })

  it('stops reading an HTML export when its signal aborts', async () => {
    const controller = new AbortController()
    const restore = forceYieldClock()
    const timer = setTimeout(() => controller.abort(), 0)
    try {
      await expect(
        readWorkbook(LARGE_HTML, { signal: controller.signal }),
      ).rejects.toMatchObject({ name: 'AbortError' })
    } finally {
      clearTimeout(timer)
      restore()
    }
  })
})

import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { fixture, hasCorpus } from '../test/corpus'

describe.skipIf(!hasCorpus)('the binary workbook corpus', () => {
  it('opens every public .xlsb workbook', async () => {
    const names = [
      'public/apache-poi/spreadsheet/Simple.xlsb',
      'public/apache-poi/spreadsheet/date.xlsb',
      'public/apache-poi/spreadsheet/comments.xlsb',
      'public/apache-poi/spreadsheet/hyperlink.xlsb',
      'public/apache-poi/spreadsheet/testVarious.xlsb',
      'public/apache-poi/spreadsheet/WithTextBox.xlsb',
      'public/libreoffice/xlsb/cond_format.xlsb',
      'public/libreoffice/xlsb/multiple_page_sizes.xlsb',
      'public/libreoffice/xlsb/universal-content.xlsb',
    ]

    for (const name of names) {
      const parts = name.split('/')
      const workbook = await readWorkbook(await fixture(...parts))
      expect(workbook.sheets.length, name).toBeGreaterThan(0)
      expect(workbook.styles.length, name).toBeGreaterThan(0)
    }
  })

  it('reads real values, styles and formulas from a binary workbook', async () => {
    const workbook = await readWorkbook(await fixture('public', 'apache-poi', 'spreadsheet', 'testVarious.xlsb'))
    const cells = workbook.sheets.flatMap((sheet) => [...sheet.cells.values()])

    expect(cells.length).toBeGreaterThan(0)
    expect(cells.some((cell) => cell.type === 'number')).toBe(true)
    expect(cells.some((cell) => cell.type === 'text')).toBe(true)
    expect(cells.some((cell) => cell.formula)).toBe(true)
    expect(workbook.styles.some((style) => style.underline)).toBe(true)
  })

  it('reads a real binary workbook with a date format', async () => {
    const workbook = await readWorkbook(await fixture('public', 'apache-poi', 'spreadsheet', 'date.xlsb'))
    const cells = [...workbook.sheets[0]!.cells.values()]

    expect(cells.some((cell) => cell.type === 'number')).toBe(true)
    expect(cells.some((cell) => /\d{1,4}[-/]\d{1,2}[-/]\d{1,4}/.test(cell.display))).toBe(true)
  })

  it('reads real binary workbook links and comments', async () => {
    const linked = await readWorkbook(await fixture('public', 'apache-poi', 'spreadsheet', 'hyperlink.xlsb'))
    const links = linked.sheets.flatMap((sheet) =>
      [...sheet.cells.values()].map((cell) => cell.link).filter(Boolean),
    )
    expect(links.length).toBeGreaterThan(0)

    const commented = await readWorkbook(await fixture('public', 'apache-poi', 'spreadsheet', 'comments.xlsb'))
    const notes = commented.sheets.flatMap((sheet) => [...(sheet.comments?.values() ?? [])])
    expect(notes.length).toBeGreaterThan(0)
    expect(notes.every((note) => note.text.length > 0)).toBe(true)
  })

  it('reads real binary workbook drawings', async () => {
    const files = [
      'public/apache-poi/spreadsheet/testVarious.xlsb',
      'public/apache-poi/spreadsheet/WithTextBox.xlsb',
      'public/libreoffice/xlsb/universal-content.xlsb',
    ]
    let drawings = 0
    for (const name of files) {
      const workbook = await readWorkbook(await fixture(...name.split('/')))
      for (const sheet of workbook.sheets) {
        drawings += sheet.images.length + sheet.charts.length + sheet.shapes.length
      }
    }
    expect(drawings).toBeGreaterThan(0)
  })

  it('reads conditional formatting from a real binary workbook', async () => {
    const workbook = await readWorkbook(
      await fixture('public', 'libreoffice', 'xlsb', 'cond_format.xlsb'),
    )
    const rule = workbook.sheets[0]!.conditional[0]

    expect(rule?.style.fill).toBe('rgb(255, 255, 0)')
    expect(rule?.test).toMatchObject({ kind: 'compare', operator: 'greaterThan', value: 5 })
  })

  it('reads a table from a real binary workbook', async () => {
    const workbook = await readWorkbook(
      await fixture('public', 'libreoffice', 'xlsb', 'pivot-table', 'position.xlsb'),
    )
    const sheet = workbook.sheets.find((candidate) => candidate.tables.length > 0)!
    const table = sheet.tables[0]!

    expect(table).toMatchObject({
      fromRow: 1,
      toRow: 13,
      fromColumn: 1,
      toColumn: 4,
      headerFill: 'rgb(79, 129, 189)',
      headerColor: 'rgb(255, 255, 255)',
      banded: true,
      autoFilter: { r1: 1, c1: 1, r2: 13, c2: 4 },
    })
    expect(sheet.autoFilters).toContainEqual({ r1: 1, c1: 1, r2: 13, c2: 4 })
  })
})

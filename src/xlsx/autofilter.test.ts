import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const sheetWith = (extra: string) =>
  '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c></row></sheetData>' +
  `${extra}</worksheet>`

async function read(extra: string) {
  return readXlsx(
    buildWorkbook([{ name: 'S' }], {
      parts: { 'xl/worksheets/sheet1.xml': sheetWith(extra) },
    }),
  )
}

async function readTable(autoFilterRef = 'A1:B3') {
  const sheet =
    '<?xml version="1.0"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c>' +
    '<c r="B1" t="inlineStr"><is><t>Status</t></is></c></row></sheetData>' +
    '<tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>'
  return readXlsx(
    buildWorkbook([{ name: 'S' }], {
      parts: {
        'xl/worksheets/sheet1.xml': sheet,
        'xl/worksheets/_rels/sheet1.xml.rels':
          '<?xml version="1.0"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>' +
          '</Relationships>',
        'xl/tables/table1.xml':
          '<?xml version="1.0"?>' +
          '<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="T" ref="A1:B3">' +
          `<autoFilter ref="${autoFilterRef}"/>` +
          '<tableStyleInfo name="TableStyleMedium3" showRowStripes="1"/>' +
          '</table>',
      },
    }),
  )
}

describe('reading an auto-filter range', () => {
  it('reads the range an auto-filter covers', async () => {
    const workbook = await read('<autoFilter ref="A1:B3"/>')
    expect(workbook.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 3, c2: 2 }])
  })

  it('reads the range a table auto-filter covers', async () => {
    const workbook = await readTable()
    expect(workbook.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 3, c2: 2 }])
    expect(workbook.sheets[0].tables[0].autoFilter).toEqual({
      r1: 1,
      c1: 1,
      r2: 3,
      c2: 2,
    })
  })

  it('ignores a malformed or absent auto-filter range', async () => {
    expect((await read('<autoFilter ref="not-a-range"/>')).sheets[0].autoFilters).toBeUndefined()
    expect((await read('')).sheets[0].autoFilters).toBeUndefined()
  })

  it('clamps an auto-filter range to the sheet bounds', async () => {
    const sheet = await read('<autoFilter ref="A1:A999999999"/>')
    expect(sheet.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 100, c2: 1 }])

    const table = await readTable('A1:Z999999999')
    expect(table.sheets[0].autoFilters).toEqual([{ r1: 1, c1: 1, r2: 100, c2: 26 }])
  })
})

import { describe, expect, it } from 'vitest'
import { readXlsx } from './read'
import { buildWorkbook } from '../test/workbook-builder'

/** A styles part whose first font, the workbook default, is the one given. */
const stylesWith = (family: string, size: number): string =>
  '<?xml version="1.0" encoding="UTF-8"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  `<fonts count="1"><font><sz val="${size}"/><name val="${family}"/></font></fonts>` +
  '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
  '<borders count="1"><border/></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>' +
  '</styleSheet>'

const sheetWithWidth = (cols: string, format = '') => [
  {
    name: 'Sheet1',
    rows: '<row r="1"><c r="A1"><v>1</v></c></row>',
    cols,
    format,
  },
]

describe('a column width', () => {
  it('is counted in the digits of the workbook default font', async () => {
    const workbook = await readXlsx(
      buildWorkbook(sheetWithWidth('<col min="2" max="2" width="22.75" customWidth="1"/>'), {
        parts: { 'xl/styles.xml': stylesWith('Verdana', 10) },
      }),
    )

    // A zero of Verdana at ten points is eight pixels, so 22.75 of them is 187.
    expect(workbook.sheets[0].columnWidths[2]).toBe(187)
  })

  it('keeps seven pixels a character when the file names no font', async () => {
    const workbook = await readXlsx(
      buildWorkbook(sheetWithWidth('<col min="2" max="2" width="22.75" customWidth="1"/>')),
    )

    expect(workbook.sheets[0].columnWidths[2]).toBe(164)
  })

  it('counts the default width in the same font', async () => {
    const workbook = await readXlsx(
      buildWorkbook(sheetWithWidth('', 'baseColWidth="10" defaultColWidth="11"'), {
        parts: { 'xl/styles.xml': stylesWith('Verdana', 10) },
      }),
    )

    // Eleven zeros of Verdana at ten points, and a column the file does not size.
    expect(workbook.sheets[0].columnWidths[3]).toBe(93)
  })
})

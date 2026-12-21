import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const sheetWith = (sheetPr: string) =>
  buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/worksheets/sheet1.xml':
        '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        sheetPr +
        '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
    },
  })

describe('reading a tab colour', () => {
  it('reads the colour the file gives a sheet tab', async () => {
    const workbook = await readXlsx(sheetWith('<sheetPr><tabColor rgb="FF00B050"/></sheetPr>'))

    expect(workbook.sheets[0].tabColor).toBe('rgb(0, 176, 80)')
  })

  it('resolves a tab colour named by theme index', async () => {
    const workbook = await readXlsx(sheetWith('<sheetPr><tabColor theme="4"/></sheetPr>'))

    expect(workbook.sheets[0].tabColor).toBe('rgb(68, 114, 196)')
  })

  it('reads no colour for a sheet the file leaves uncoloured', async () => {
    const workbook = await readXlsx(sheetWith(''))

    expect(workbook.sheets[0].tabColor).toBeNull()
  })

  it('reads whether a sheet is protected', async () => {
    const locked = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: {
          'xl/worksheets/sheet1.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>' +
            '<sheetProtection sheet="1" objects="1" scenarios="1"/></worksheet>',
        },
      }),
    )
    const open = await readXlsx(sheetWith(''))

    expect(locked.sheets[0].protected).toBe(true)
    expect(open.sheets[0].protected).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const workbookWith = (view: string) =>
  buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/worksheets/sheet1.xml':
        '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetViews><sheetView workbookViewId="0"${view}/></sheetViews>` +
        '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
    },
  })

describe('reading the gridline flag', () => {
  it('hides the gridlines when the view says so', async () => {
    const workbook = await readXlsx(workbookWith(' showGridLines="0"'))

    expect(workbook.sheets[0].gridlines).toBe(false)
  })

  it('shows the gridlines when the view does not hide them', async () => {
    const workbook = await readXlsx(workbookWith(''))

    expect(workbook.sheets[0].gridlines).toBe(true)
  })
})

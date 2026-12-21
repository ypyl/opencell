import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const worksheet = (view: string, rows?: string) =>
  `<?xml version="1.0"?><worksheet><sheetViews>${view}</sheetViews><sheetData>${rows ?? ''}</sheetData></worksheet>`

const read = (view: string, rows?: string) =>
  readXlsx(
    buildWorkbook([{ name: 'S' }], {
      parts: { 'xl/worksheets/sheet1.xml': worksheet(view, rows) },
    }),
  )

describe('reading a frozen pane', () => {
  it('reads the split counts', async () => {
    const workbook = await read('<sheetView><pane xSplit="1" ySplit="2" state="frozen"/></sheetView>')

    expect(workbook.sheets[0].frozen).toEqual({ rows: 2, columns: 1 })
  })

  it('reads the first unfrozen cell when the splits are absent', async () => {
    const workbook = await read('<sheetView><pane topLeftCell="B3" state="frozen"/></sheetView>')

    expect(workbook.sheets[0].frozen).toEqual({ rows: 2, columns: 1 })
  })

  it('ignores a pane that is not frozen', async () => {
    const workbook = await read('<sheetView><pane xSplit="1" ySplit="1" state="split"/></sheetView>')

    expect(workbook.sheets[0].frozen).toEqual({ rows: 0, columns: 0 })
  })

  it('leaves a row and a column scrollable when the file freezes too much', async () => {
    const workbook = await read(
      '<sheetView><pane xSplit="200" ySplit="200" state="frozen"/></sheetView>',
      '<row r="3"><c r="C3"><v>3</v></c></row>',
    )

    expect(workbook.sheets[0].frozen.rows).toBeLessThan(workbook.sheets[0].rowCount)
    expect(workbook.sheets[0].frozen.columns).toBeLessThan(workbook.sheets[0].columnCount)
  })

  it('reads a sheet with no sheet views at all', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }]),
    )

    expect(workbook.sheets[0].frozen).toEqual({ rows: 0, columns: 0 })
  })
})

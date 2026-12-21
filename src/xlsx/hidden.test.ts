import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

describe('reading what a sheet hides', () => {
  it('reports a hidden row and a hidden column', async () => {
    const workbook = await readXlsx(
      buildWorkbook([
        {
          name: 'S',
          cols: '<col min="2" max="2" width="20" hidden="1"/>',
          rows: '<row r="2" hidden="1"><c r="B2"><v>1</v></c></row>',
        },
      ]),
    )

    expect(workbook.sheets[0].hiddenRows).toEqual([2])
    expect(workbook.sheets[0].hiddenColumns).toEqual([2])
  })

  it('reports nothing hidden for a plain sheet', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }]),
    )

    expect(workbook.sheets[0].hiddenRows).toEqual([])
    expect(workbook.sheets[0].hiddenColumns).toEqual([])
  })
})

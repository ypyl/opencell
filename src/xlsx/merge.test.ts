import { describe, expect, it } from 'vitest'
import { fixture, hasCorpus } from '../test/corpus'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const worksheet = (merges: string) =>
  `<?xml version="1.0"?><worksheet><sheetData/><mergeCells>${merges}</mergeCells></worksheet>`

describe('reading the merges a sheet declares', () => {
  it('reads two ranges into their corners', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: {
          'xl/worksheets/sheet1.xml': worksheet(
            '<mergeCell ref="A1:C2"/><mergeCell ref="D5:D9"/>',
          ),
        },
      }),
    )

    expect(workbook.sheets[0].merges).toEqual([
      { r1: 1, c1: 1, r2: 2, c2: 3 },
      { r1: 5, c1: 4, r2: 9, c2: 4 },
    ])
  })

  it('drops a range that covers a single cell', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S' }], {
        parts: { 'xl/worksheets/sheet1.xml': worksheet('<mergeCell ref="B2"/>') },
      }),
    )

    expect(workbook.sheets[0].merges).toEqual([])
  })

  it('refuses a merged range larger than the cell limit', async () => {
    const largeSheet =
      '<?xml version="1.0"?><worksheet>' +
      '<sheetData><row r="1048576"><c r="XFD1048576"><v>1</v></c></row></sheetData>' +
      '<mergeCells><mergeCell ref="A1:XFD1048576"/></mergeCells></worksheet>'

    await expect(
      readXlsx(
        buildWorkbook([{ name: 'S' }], {
          parts: { 'xl/worksheets/sheet1.xml': largeSheet },
        }),
      ),
    ).rejects.toThrow(/cell limit/)
  })
})

describe.skipIf(!hasCorpus)('the merges in the corpus', () => {
  it('counts the merges of a real workbook', async () => {
    const workbook = await readXlsx(await fixture('xlsx', 'twin-modern'))

    expect(workbook.sheets.flatMap((sheet) => sheet.merges)).toHaveLength(17)
  })
})

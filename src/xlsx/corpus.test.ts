import { describe, expect, it } from 'vitest'
import { fixture, hasCorpus } from '../test/corpus'
import { readXlsx } from './read'

/**
 * The real files, not the ones a test can build. They catch what a hand-written
 * zip cannot: an Excel file that omits `r` attributes, a 1904 workbook, a
 * workbook with no sheet at all.
 *
 * The two files in `large/` are left out on purpose: 4 million cells is a manual
 * check, not something to run on every save.
 */
describe.skipIf(!hasCorpus)('the corpus', () => {
  it('opens the small workbooks', async () => {
    const names = [
      'xlsx/formula-showcase',
      'xlsx/twin-modern',
      'xlsx/mac-twin',
      'xlsx/small-workbook',
      'xlsx/large-text',
      'xlsx/private-business',
      'xlsx/small-planets',
    ]

    for (const name of names) {
      const [folder, file] = name.split('/')
      const workbook = await readXlsx(await fixture(folder, file))
      expect(workbook.sheets.length, name).toBeGreaterThan(0)
    }
  })

  it('keeps the value types of a workbook made for testing formulas', async () => {
    const workbook = await readXlsx(await fixture('xlsx', 'formula-showcase'))
    const cells = workbook.sheets.flatMap((sheet) => [...sheet.cells.values()])

    expect(workbook.sheets.length).toBeGreaterThan(0)
    expect(workbook.sheets.some((sheet) => sheet.hidden)).toBe(true)
    expect(cells.filter((cell) => cell.type === 'number').length).toBeGreaterThan(100)
  })

  it('refuses the workbook that holds no sheet', async () => {
    await expect(readXlsx(await fixture('xlsx', 'no-sheet'))).rejects.toThrow(/not a workbook/)
  })

  it('reads a 1904 workbook', async () => {
    const workbook = await readXlsx(await fixture('xlsx', 'mac-twin'))

    expect(workbook.sheets).toHaveLength(3)
  })
})
describe.skipIf(!hasCorpus)('the pictures in the corpus', () => {
  it("reads every picture of the calibration workbook", async () => {
    const workbook = await readXlsx(await fixture('xlsx', 'picture-heavy'))
    const images = workbook.sheets.flatMap((sheet) => sheet.images)

    // 84 media files, 104 placements: the sheet reuses some pictures.
    // 84 media files, 104 placements: the sheet reuses some pictures, and a few
    // anchors carry no embedded picture at all.
    expect(images).toHaveLength(104)
    expect(images.filter((image) => image.src?.startsWith('data:image/')).length).toBeGreaterThanOrEqual(84)
    expect(images.every((image) => image.width > 0 && image.height > 0)).toBe(true)
  })
})

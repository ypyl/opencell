import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { fixture, hasCorpus } from '../test/corpus'

/**
 * The legacy half of the corpus. The Mac pair is the one document that exists in
 * both formats with the same content, so it is the pair the two readers are
 * compared on. The legacy and modern twins share a name and nothing else: one
 * legacy file is a one-cell stub.
 */
describe.skipIf(!hasCorpus)('the legacy corpus', () => {
  it('opens every readable legacy workbook', async () => {
    const names = [
      'twin-legacy',
      'mac-twin',
      'business-legacy',
      'matrix-legacy',
      'small-legacy',
      'export-template',
    ]

    for (const name of names) {
      const workbook = await readWorkbook(await fixture('xls', name))
      expect(workbook.sheets.length, name).toBeGreaterThan(0)
      expect(workbook.styles.length, name).toBeGreaterThan(0)
    }
  })

  it('reads the same document in both formats', async () => {
    const legacy = await readWorkbook(await fixture('xls', 'mac-twin'))
    const modern = await readWorkbook(await fixture('xlsx', 'mac-twin'))

    expect(legacy.sheets.map((sheet) => sheet.name)).toEqual(
      modern.sheets.map((sheet) => sheet.name),
    )
    expect(legacy.sheets.map((sheet) => sheet.cells.size)).toEqual(
      modern.sheets.map((sheet) => sheet.cells.size),
    )
  })

  it('reads a legacy workbook with its numbers', async () => {
    const workbook = await readWorkbook(await fixture('xls', 'business-legacy'))
    const cells = [...workbook.sheets[0].cells.values()]

    expect(cells.length).toBeGreaterThan(1000)
    expect(cells.some((cell) => cell.type === 'number')).toBe(true)
    expect(cells.some((cell) => cell.type === 'text')).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { cellKey } from '../model/types'
import { fixture, hasCorpus } from '../test/corpus'

describe.skipIf(!hasCorpus)('the HTML table corpus', () => {
  for (const name of ['html-export', 'html-export-twin']) {
    it(`opens ${name} as a styled HTML table sheet`, async () => {
      const workbook = await readWorkbook(await fixture('xls', name))
      const sheet = workbook.sheets[0]

      expect(sheet.name).not.toBe('')
      expect(sheet.gridlines).toBe(false)
      expect(sheet.cells.get(cellKey(1, 1))?.display).not.toBe('')
      expect(sheet.cells.get(cellKey(2, 1))?.display).not.toBe('')

      const link = sheet.cells.get(cellKey(2, 7))!
      expect(link.display).toContain('@')
      expect(link.link).toMatch(/^mailto:/)
      expect(workbook.styles[link.style].underline).toBe(true)

      const header = workbook.styles[sheet.cells.get(cellKey(1, 1))!.style]
      expect(header.bold).toBe(true)
      expect(header.align).toBe('center')
      expect(sheet.merges.length).toBeGreaterThan(0)
      expect(sheet.rowHeights[1]).toBe(51)
      expect(sheet.columnWidths[1]).toBeGreaterThan(100)
    })
  }
})

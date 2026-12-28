import type { Sheet } from '../model/types'

export type SearchMatch = { sheet: string; row: number; column: number }

type SearchableSheet = Pick<Sheet, 'name' | 'cells' | 'hiddenRows' | 'hiddenColumns' | 'rowCount' | 'columnCount'>

export type SearchIndexEntry = { row: number; column: number; text: string }

export type SearchIndex = {
  sheets: { name: string; entries: SearchIndexEntry[] }[]
}

/**
 * Prepare a workbook's visible cells once: lowercased displayed text in sheet,
 * row and column order, without hidden rows, hidden columns, out-of-bounds
 * cells or empty displayed text.
 */
export function buildSearchIndex(sheets: SearchableSheet[]): SearchIndex {
  return {
    sheets: sheets.map((sheet) => {
      const hiddenRows = new Set(sheet.hiddenRows)
      const hiddenColumns = new Set(sheet.hiddenColumns)
      const entries: SearchIndexEntry[] = []
      for (const [key, cell] of sheet.cells) {
        const [row, column] = key.split(':').map(Number)
        if (
          !Number.isSafeInteger(row) ||
          !Number.isSafeInteger(column) ||
          row < 1 ||
          column < 1 ||
          row > sheet.rowCount ||
          column > sheet.columnCount ||
          hiddenRows.has(row) ||
          hiddenColumns.has(column)
        ) {
          continue
        }
        const display = cell?.display ?? ''
        if (display === '') continue
        entries.push({ row, column, text: display.toLowerCase() })
      }
      entries.sort((left, right) => left.row - right.row || left.column - right.column)
      return { name: sheet.name, entries }
    }),
  }
}

/**
 * Every cell on the visible sheets whose displayed text contains the query,
 * ignoring case, in sheet, row and column order. Hidden rows and columns are
 * skipped. A prepared index avoids walking the cell maps per query.
 */
export function findMatches(
  input: SearchIndex | SearchableSheet[],
  query: string,
): SearchMatch[] {
  if (!query) return []
  const index = Array.isArray(input) ? buildSearchIndex(input) : input
  const needle = query.toLowerCase()
  const matches: SearchMatch[] = []

  for (const sheet of index.sheets) {
    for (const entry of sheet.entries) {
      if (entry.text.includes(needle)) {
        matches.push({ sheet: sheet.name, row: entry.row, column: entry.column })
      }
    }
  }

  return matches
}

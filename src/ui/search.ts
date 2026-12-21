import type { Sheet } from '../model/types'

export type SearchMatch = { sheet: string; row: number; column: number }

type SearchableSheet = Pick<Sheet, 'name' | 'cells' | 'hiddenRows' | 'hiddenColumns' | 'rowCount' | 'columnCount'>

/**
 * Every cell on the visible sheets whose displayed text contains the query,
 * ignoring case, in sheet, row and column order. Hidden rows and columns are
 * skipped, and in-memory edits replace the stored display text.
 */
export function findMatches(
  sheets: SearchableSheet[],
  edits: Record<string, Record<string, string>>,
  query: string,
): SearchMatch[] {
  if (!query) return []
  const needle = query.toLowerCase()
  const matches: SearchMatch[] = []

  // shortcut: search walks every populated cell on each query change, build a per-sheet index when a workbook large enough to lag is opened.
  for (const sheet of sheets) {
    const hiddenRows = new Set(sheet.hiddenRows)
    const hiddenColumns = new Set(sheet.hiddenColumns)
    const sheetEdits = edits[sheet.name] ?? {}
    const keys = new Set<string>(sheet.cells.keys())
    for (const key of Object.keys(sheetEdits)) keys.add(key)

    const found: SearchMatch[] = []
    for (const key of keys) {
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

      const display = sheetEdits[key] ?? sheet.cells.get(key)?.display ?? ''
      if (display.toLowerCase().includes(needle)) found.push({ sheet: sheet.name, row, column })
    }

    found.sort((a, b) => a.row - b.row || a.column - b.column)
    matches.push(...found)
  }

  return matches
}

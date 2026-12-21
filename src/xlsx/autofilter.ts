import type { MergeRange } from '../model/types'

/** The rectangle a sheet's auto-filter covers, or null when it has none. */
export function readAutoFilter(document: Document): MergeRange | null {
  const node = [...document.getElementsByTagName('*')].find((element) => element.localName === 'autoFilter')
  const ref = node?.getAttribute('ref')?.trim()
  if (!ref) return null
  const [from, to] = ref.split(':')
  const start = corner(from)
  const end = corner(to ?? from)
  if (!start || !end) return null
  return {
    r1: Math.min(start.row, end.row),
    c1: Math.min(start.column, end.column),
    r2: Math.max(start.row, end.row),
    c2: Math.max(start.column, end.column),
  }
}

function corner(reference: string | undefined): { row: number; column: number } | null {
  if (!reference) return null
  const match = /^\$?([A-Za-z]+)\$?([1-9]\d*)$/.exec(reference.trim())
  if (!match) return null
  let column = 0
  for (const character of match[1].toUpperCase()) {
    column = column * 26 + (character.charCodeAt(0) - 64)
    if (!Number.isSafeInteger(column)) return null
  }
  const row = Number(match[2])
  return Number.isSafeInteger(row) ? { row, column } : null
}

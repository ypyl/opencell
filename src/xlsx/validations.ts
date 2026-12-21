import type { ListValidation, MergeRange } from '../model/types'

/** Inline list validations the sheet's data-validation part declares. */
export function readValidations(document: Document): ListValidation[] {
  const validations: ListValidation[] = []
  for (const node of [...document.getElementsByTagName('*')].filter(
    (element) => element.localName === 'dataValidation',
  )) {
    if (node.getAttribute('type') !== 'list') continue
    const ranges = parseRanges(node.getAttribute('sqref'))
    if (ranges.length === 0) continue
    const formula = [...node.children].find((child) => child.localName === 'formula1')?.textContent?.trim() ?? ''
    const values = inlineValues(formula)
    if (values.length === 0) continue
    const allowBlank =
      node.getAttribute('allowBlank') === '1' || node.getAttribute('allowBlank') === 'true'
    validations.push({ ranges, values, allowBlank })
  }
  return validations
}

function inlineValues(raw: string): string[] {
  if (raw.length < 2 || !raw.startsWith('"') || !raw.endsWith('"')) return []
  const inner = raw.slice(1, -1).replace(/""/g, '"')
  return inner
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value !== '')
}

function parseRanges(address: string | null): MergeRange[] {
  if (!address) return []
  return address
    .trim()
    .split(/\s+/)
    .map((part) => {
      const [from, to] = part.split(':')
      const start = corner(from)
      const end = corner(to ?? from)
      if (!start || !end) return null
      return {
        r1: Math.min(start.row, end.row),
        c1: Math.min(start.column, end.column),
        r2: Math.max(start.row, end.row),
        c2: Math.max(start.column, end.column),
      }
    })
    .filter((range): range is MergeRange => range !== null)
}

function corner(reference: string | undefined): { row: number; column: number } | null {
  if (!reference) return null
  const match = /^([A-Za-z]+)([1-9]\d*)$/.exec(reference.trim())
  if (!match) return null
  let column = 0
  for (const character of match[1].toUpperCase()) {
    column = column * 26 + (character.charCodeAt(0) - 64)
    if (!Number.isSafeInteger(column)) return null
  }
  const row = Number(match[2])
  return Number.isSafeInteger(row) ? { row, column } : null
}

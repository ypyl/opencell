import type { CellValidation, Cell } from '../model/types'
import { clampRange } from '../model/types'

/**
 * Read the validation prompts and list constraints a worksheet declares. A
 * malformed validation block is metadata, not data, so the caller keeps the
 * sheet open when nothing usable can be read.
 */
export function readValidations(
  document: Document,
  cells: Map<string, Cell>,
  rows: number,
  columns: number,
): Map<string, CellValidation> {
  const validations = new Map<string, CellValidation>()
  for (const node of [...document.getElementsByTagName('*')].filter((n) => n.localName === 'dataValidation')) {
    const sqref = node.getAttribute('sqref') ?? [...node.children].find((c) => c.localName === 'sqref')?.textContent ?? ''
    const ranges = parseRanges(sqref, rows, columns)
    if (ranges.length === 0) continue
    const promptTitle = node.getAttribute('promptTitle') ?? undefined
    const prompt = node.getAttribute('prompt') ?? undefined
    const showInput = node.getAttribute('showInputMessage') !== '0' && node.getAttribute('showInputMessage') !== 'false'
    const type = node.getAttribute('type')
    const list = type === 'list' && showInput ? readList(node, cells) : undefined
    const showDropdown = node.getAttribute('showDropDown') !== '1' && node.getAttribute('showDropDown') !== 'true'
    if (!promptTitle && !prompt && !list) continue
    const validation: CellValidation = {
      ...(promptTitle ? { promptTitle } : {}),
      ...(prompt ? { prompt: showInput ? prompt : undefined } : {}),
      ...(list ? { list } : {}),
      showDropdown,
    }
    for (const range of ranges) {
      for (let row = range.r1; row <= range.r2; row += 1) {
        for (let column = range.c1; column <= range.c2; column += 1) {
          validations.set(`${row}:${column}`, validation)
        }
      }
    }
  }
  return validations
}

function parseRanges(text: string, rows: number, columns: number) {
  const ranges = []
  for (const part of text.trim().split(/\s+/)) {
    if (!part) continue
    const [from, to] = part.split(':')
    const start = parseCell(from ?? '')
    const end = parseCell(to ?? from ?? '')
    if (!start || !end) continue
    const clamped = clampRange({ r1: start.row, c1: start.column, r2: end.row, c2: end.column }, rows, columns)
    if (clamped) ranges.push(clamped)
  }
  return ranges
}

function parseCell(reference: string): { row: number; column: number } | null {
  const match = /^([A-Za-z]+)([1-9]\d*)$/.exec(reference.trim())
  if (!match) return null
  let column = 0
  for (const character of match[1]!.toUpperCase()) column = column * 26 + character.charCodeAt(0) - 64
  const row = Number(match[2])
  if (!Number.isSafeInteger(row) || !Number.isSafeInteger(column) || row < 1 || column < 1) return null
  return { row, column }
}

function readList(node: Element, cells: Map<string, Cell>): string[] | undefined {
  const formulaNode =
    [...node.children].find((child) => child.localName === 'formula1') ??
    [...node.getElementsByTagName('*')].find((child) => child.localName === 'formula1')
  const formula = (node.getAttribute('formula1') ?? formulaNode?.textContent ?? '').trim()
  if (!formula) return undefined
  if (formula.startsWith('"') || formula.endsWith('"')) {
    const text = formula.replace(/^"|"$/g, '').replace(/""/g, '"')
    return text.split(',').map((value) => value.trim()).filter(Boolean)
  }
  const [from, to] = formula.split(':')
  const start = parseCell(from ?? '')
  const end = parseCell(to ?? from ?? '')
  if (!start || !end) return undefined
  const values: string[] = []
  const seen = new Set<string>()
  for (let row = Math.min(start.row, end.row); row <= Math.max(start.row, end.row); row += 1) {
    for (let column = Math.min(start.column, end.column); column <= Math.max(start.column, end.column); column += 1) {
      const cell = cells.get(`${row}:${column}`)
      const value = cell?.display.trim()
      if (!value || seen.has(value)) continue
      seen.add(value)
      values.push(value)
    }
  }
  return values.length > 0 ? values : undefined
}

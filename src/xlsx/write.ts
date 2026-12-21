/**
 * Rewrite the cell values of one sheet part, and say which cells could not be written.
 *
 * The part is parsed and serialised again rather than patched as text. A regex over XML
 * is how a writer corrupts a file it does not fully understand, and this one already
 * understands the shape.
 */
import { parseXmlDocument } from './xml'

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'

export type RewriteResult = { xml: string; skipped: string[] }

export function rewriteSheet(xml: string, edits: Map<string, string>): RewriteResult {
  const document = parseXmlDocument(xml, () => {
    throw new Error('a sheet part is not valid XML')
  })
  // Elements are created in the sheet's own namespace. An unqualified <v> serialises
  // as <v xmlns=">, which Excel reads as an element it does not know.
  const skipped: string[] = []

  for (const [key, value] of edits) {
    const [row, column] = key.split(':').map(Number)
    const cell = findCell(document, row, column)
    if (!cell) {
      skipped.push(address(row, column))
      continue
    }
    writeCell(document, cell, value)
  }

  return { xml: new XMLSerializer().serializeToString(document), skipped }
}

function findCell(document: Document, row: number, column: number): Element | null {
  let rowIndex = 0

  for (const node of document.getElementsByTagNameNS('*', 'row')) {
    const declared = node.getAttribute('r')
    rowIndex = declared ? Number(declared) : rowIndex + 1
    if (rowIndex > row) break
    if (rowIndex !== row) continue

    let columnIndex = 0
    for (const cell of node.getElementsByTagNameNS('*', 'c')) {
      const reference = cell.getAttribute('r')
      columnIndex = reference ? columnsOf(reference) : columnIndex + 1
      if (columnIndex === column) return cell
      if (columnIndex > column) break
    }
  }

  return null
}

function writeCell(document: Document, cell: Element, value: string): void {
  while (cell.firstChild) cell.removeChild(cell.firstChild)

  const numeric = /^-?\d+(\.\d+)?$/.test(value)
  if (numeric) {
    cell.removeAttribute('t')
    const v = document.createElementNS(NS, 'v')
    v.textContent = value
    cell.appendChild(v)
    return
  }

  cell.setAttribute('t', 'inlineStr')
  const inline = document.createElementNS(NS, 'is')
  const text = document.createElementNS(NS, 't')
  // Preserve the spaces a user typed, which XML would otherwise collapse.
  text.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve')
  text.textContent = value
  inline.appendChild(text)
  cell.appendChild(inline)
}

function columnsOf(reference: string): number {
  let column = 0
  for (const character of reference) {
    const code = character.charCodeAt(0)
    if (code < 65 || code > 90) break
    column = column * 26 + (code - 64)
  }
  return column || 1
}

function address(row: number, column: number): string {
  let name = ''
  let remaining = column
  while (remaining > 0) {
    const letter = (remaining - 1) % 26
    name = String.fromCharCode(65 + letter) + name
    remaining = Math.floor((remaining - 1) / 26)
  }
  return `${name}${row}`
}

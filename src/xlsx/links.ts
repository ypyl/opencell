import type { Zip } from '../zip/zip'
import { parseXmlDocument } from './xml'

/**
 * A cell can carry a URL, and a URL in a workbook is attacker-controlled. Only the
 * three schemes a link should use are kept; anything else is dropped, and the cell
 * draws as plain text.
 */
const SAFE = /^(https?|mailto):/i

export function safeLink(target: string | null | undefined): string | null {
  if (!target) return null
  const trimmed = target.trim()
  return SAFE.test(trimmed) ? trimmed : null
}

export type LinkTarget =
  | { kind: 'external'; url: string }
  | { kind: 'internal'; sheet: string; row: number; column: number }

/** The targets a sheet's hyperlinks point at, keyed `row:column`. */
export async function readLinks(
  zip: Zip,
  sheetPart: string,
  sheetDocument: Document,
): Promise<Map<string, LinkTarget>> {
  const links = new Map<string, LinkTarget>()
  const entries = [
    ...sheetDocument.getElementsByTagName('*'),
  ].filter((node) => node.localName === 'hyperlink')
  if (entries.length === 0) return links

  const relationships = await relationshipsOf(zip, sheetPart)

  for (const entry of entries) {
    const reference = entry.getAttribute('ref')
    if (!reference) continue
    const id =
      entry.getAttribute('r:id') ??
      entry.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
    const cell = addressOf(reference)
    if (!cell) continue

    if (id) {
      const target = safeLink(relationships.get(id))
      if (target) links.set(cell, { kind: 'external', url: target })
      continue
    }

    const internal = internalTarget(entry.getAttribute('location'))
    if (internal) links.set(cell, { kind: 'internal', ...internal })
  }

  return links
}

function internalTarget(location: string | null): { sheet: string; row: number; column: number } | null {
  const raw = location?.trim()
  if (!raw) return null
  const bang = raw.lastIndexOf('!')
  if (bang <= 0 || bang === raw.length - 1) return null

  let sheet = raw.slice(0, bang).trim()
  if (sheet.startsWith("'")) {
    if (!sheet.endsWith("'") || sheet.length < 2) return null
    sheet = sheet.slice(1, -1).replace(/''/g, "'")
  }
  if (!sheet) return null

  const first = raw.slice(bang + 1).trim().split(':')[0].replace(/\$/g, '')
  const match = /^([A-Za-z]+)([1-9][0-9]*)$/.exec(first)
  if (!match) return null
  let column = 0
  for (const character of match[1].toUpperCase()) {
    column = column * 26 + (character.charCodeAt(0) - 64)
    if (!Number.isSafeInteger(column)) return null
  }
  const row = Number(match[2])
  if (!Number.isSafeInteger(row) || row < 1 || column < 1) return null
  return { sheet, row, column }
}

function addressOf(reference: string): string | null {
  const first = reference.split(':')[0]
  const match = /^([A-Z]+)(\d+)$/.exec(first.trim().toUpperCase())
  if (!match) return null

  let column = 0
  for (const character of match[1]) column = column * 26 + (character.charCodeAt(0) - 64)
  return `${Number(match[2])}:${column}`
}

async function relationshipsOf(zip: Zip, part: string): Promise<Map<string, string>> {
  const directory = part.slice(0, part.lastIndexOf('/'))
  const name = part.slice(part.lastIndexOf('/') + 1)
  const rels = `${directory}/_rels/${name}.rels`
  const map = new Map<string, string>()
  if (!zip.entries.has(rels)) return map

  const document = parse(await readText(zip, rels))
  for (const node of [...document.getElementsByTagName('*')].filter(
    (element) => element.localName === 'Relationship',
  )) {
    const id = node.getAttribute('Id')
    const target = node.getAttribute('Target')
    if (id && target) map.set(id, target)
  }
  return map
}

async function readText(zip: Zip, part: string): Promise<string> {
  return new TextDecoder().decode(await zip.read(part))
}

function parse(text: string): Document {
  return parseXmlDocument(text, () => {
    throw new Error('a sheet part is not valid XML')
  })
}

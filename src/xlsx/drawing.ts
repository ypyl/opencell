import { LIMITS } from '../limits'
import type { Zip } from '../zip/zip'
import { parseXmlDocument } from './xml'

/**
 * The parts a drawing is spread over: the sheet points at a drawing, the drawing
 * holds the anchors, its relationships name the media and the theme. These helpers
 * are shared by the picture reader and the shape reader for that reason.
 */

export async function relationshipsOf(zip: Zip, part: string): Promise<Map<string, string>> {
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
    if (!id || !target) continue
    map.set(id, resolve(directory, target))
  }
  return map
}

/** `../media/image1.png` from `xl/drawings` is `xl/media/image1.png`. */
export function resolve(directory: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = `${directory}/${target}`.split('/')
  const out: string[] = []
  for (const part of parts) {
    if (part === '..') out.pop()
    else if (part !== '.') out.push(part)
  }
  return out.join('/')
}

export async function readBytes(zip: Zip, part: string): Promise<Uint8Array> {
  return zip.read(part)
}

export async function readText(zip: Zip, part: string): Promise<string> {
  return new TextDecoder().decode(await zip.read(part))
}

export function parse(text: string): Document {
  return parseXmlDocument(text, () => {
    throw new Error('a drawing part is not valid XML')
  })
}

/**
 * Excel writes VML text boxes with loose HTML inside them, such as an unclosed
 * `<br>`. Close common void tags before XML parsing; a part that still cannot
 * be parsed returns null so the workbook can open without that drawing.
 */
export function parseVml(text: string): Document | null {
  const cleaned = text
    .replace(/&nbsp;/gi, '&#160;')
    .replace(/<br\s*\/?>/gi, '<br/>\n')
    .replace(/<(hr|img)([^>]*)>/gi, (_match, tag: string, attributes: string) =>
      attributes.trim().endsWith('/') ? `<${tag}${attributes}>` : `<${tag}${attributes}/>`,
    )
  try {
    return parse(cleaned)
  } catch {
    return null
  }
}

export function elements(node: Document | Element, name: string): Element[] {
  const all = [...node.getElementsByTagName('*')]
  return all.filter((element) => element.localName === name)
}

export function text(node: Element, name: string): string | null {
  const found = [...node.children].find((child) => child.localName === name)
  return found ? (found.textContent ?? '') : null
}

export const EMU_PER_PIXEL = 9525

/** A drawing's anchor, before it is turned into pixels. */
export type Anchor = {
  fromRow: number
  fromColumn: number
  fromRowOffset: number
  fromColumnOffset: number
  toRow: number
  toColumn: number
  toRowOffset: number
  toColumnOffset: number
}

export type Corner = { row: number; column: number; rowOffset: number; columnOffset: number }

export function corner(anchor: Element, name: string): Corner | null {
  const node = elements(anchor, name)[0]
  if (!node) return null

  const row = coordinate(text(node, 'row'), LIMITS.rows)
  const column = coordinate(text(node, 'col'), LIMITS.columns)
  const rowOffset = offset(text(node, 'rowOff'))
  const columnOffset = offset(text(node, 'colOff'))
  if (row === null || column === null || rowOffset === null || columnOffset === null) return null

  return { row, column, rowOffset, columnOffset }
}

/** An anchor corner is zero-based and may not point outside the sheet limits. */
export function coordinate(raw: string | null, limit: number): number | null {
  const value = Number(raw ?? 0)
  return Number.isInteger(value) && value >= 0 && value <= limit ? value : null
}

export function offset(raw: string | null): number | null {
  const value = Number(raw ?? 0)
  return Number.isFinite(value) ? value : null
}

export function extension(anchor: Element, name: string): number {
  const ext = elements(anchor, 'ext')[0]
  return ext ? Number(ext.getAttribute(name) ?? 0) : 0
}

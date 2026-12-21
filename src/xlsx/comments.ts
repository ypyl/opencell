import { WorkbookError } from '../limits'
import type { Zip } from '../zip/zip'
import type { CellComment } from '../model/types'
import { parseXmlDocument } from './xml'

/**
 * The notes a modern workbook attaches to cells. A missing or malformed comments
 * part is not a workbook failure: the sheet opens with its cells intact and no
 * notes, because a note is metadata rather than cell data.
 */
export async function readComments(zip: Zip, sheetPart: string): Promise<Map<string, CellComment>> {
  const comments = new Map<string, CellComment>()
  try {
    const target = await commentsPart(zip, sheetPart)
    if (!target) return comments
    const xml = new TextDecoder().decode(await zip.read(target))
    const document = parseXmlDocument(xml, () => {
      throw new Error('a comments part is not valid XML')
    })

    const authorsNode = [...document.getElementsByTagName('*')].find((node) => node.localName === 'authors')
    const authors = authorsNode
      ? [...authorsNode.children]
          .filter((node) => node.localName === 'author')
          .map((node) => (node.textContent ?? '').trim())
      : []

    for (const node of [...document.getElementsByTagName('*')].filter(
      (element) => element.localName === 'comment',
    )) {
      const cell = cellKeyOf(node.getAttribute('ref'))
      if (!cell) continue
      const text = textOf(node)
      if (!text) continue
      const author = authors[Number(node.getAttribute('authorId') ?? -1)] ?? ''
      comments.set(cell, { text, author: author || null })
    }
  } catch (cause) {
    if (cause instanceof WorkbookError) throw cause
    return new Map()
  }
  return comments
}

async function commentsPart(zip: Zip, sheetPart: string): Promise<string | null> {
  const directory = sheetPart.slice(0, sheetPart.lastIndexOf('/'))
  const name = sheetPart.slice(sheetPart.lastIndexOf('/') + 1)
  const rels = `${directory}/_rels/${name}.rels`
  if (!zip.entries.has(rels)) return null
  const xml = new TextDecoder().decode(await zip.read(rels))
  let document: Document
  try {
    document = parseXmlDocument(xml, () => {
      throw new Error('a comments relationship part is not valid XML')
    })
  } catch (cause) {
    if (cause instanceof WorkbookError) throw cause
    return null
  }
  const relationship = [...document.getElementsByTagName('*')].find(
    (node) =>
      node.localName === 'Relationship' &&
      (node.getAttribute('Type') ?? '').replace(/\/$/, '').endsWith('/comments'),
  )
  const target = relationship?.getAttribute('Target')
  return target ? resolveFrom(directory, target) : null
}

function resolveFrom(directory: string, target: string): string | null {
  const base = target.startsWith('/') ? [] : directory.split('/').filter(Boolean)
  if (target.startsWith('/')) base.length = 0
  for (const segment of target.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') {
      if (base.length === 0) return null
      base.pop()
      continue
    }
    base.push(segment)
  }
  return base.length > 0 ? base.join('/') : null
}

function cellKeyOf(reference: string | null): string | null {
  const match = /^([A-Za-z]+)([1-9]\d*)$/.exec((reference ?? '').trim())
  if (!match) return null
  let column = 0
  for (const character of match[1].toUpperCase()) {
    column = column * 26 + (character.charCodeAt(0) - 64)
    if (!Number.isSafeInteger(column)) return null
  }
  const row = Number(match[2])
  return Number.isSafeInteger(row) ? `${row}:${column}` : null
}

function textOf(node: Element): string {
  const textNode = [...node.children].find((child) => child.localName === 'text')
  if (!textNode) return ''
  const parts = [...textNode.getElementsByTagName('*')]
    .filter((child) => child.localName === 't')
    .map((child) => child.textContent ?? '')
  const text = parts.length > 0 ? parts.join('') : (textNode.textContent ?? '')
  return text.trim()
}

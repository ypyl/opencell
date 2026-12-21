import { createYielder, throwIfAborted } from '../cooperative'
import { LIMITS, WorkbookError, overLimit } from '../limits'
import { DEFAULT_STYLE, type ResolvedStyle } from '../model/style'
import { cellKey, clampRange, type Cell, type MergeRange, type Sheet, type Workbook } from '../model/types'
import { safeLink } from '../xlsx/links'

/**
 * An Excel HTML table export: a classic `.xls` saved as HTML. The table carries the
 * cells and their styles, links, spans, sizes and worksheet metadata; VML drawings
 * and scripts are ignored.
 */

type Declarations = Record<string, string>

type StyleSheet = {
  classes: Map<string, Declarations>
  tags: Map<string, Declarations>
}

const DEFAULT_COLUMN = 96
const DEFAULT_ROW = 17
const DEFAULT_ROWS = 100
const DEFAULT_COLUMNS = 26

const NAMED_COLOURS: Record<string, string> = {
  black: 'rgb(0, 0, 0)',
  white: 'rgb(255, 255, 255)',
  red: 'rgb(255, 0, 0)',
  green: 'rgb(0, 128, 0)',
  lime: 'rgb(0, 255, 0)',
  blue: 'rgb(0, 0, 255)',
  yellow: 'rgb(255, 255, 0)',
  aqua: 'rgb(0, 255, 255)',
  cyan: 'rgb(0, 255, 255)',
  fuchsia: 'rgb(255, 0, 255)',
  magenta: 'rgb(255, 0, 255)',
  purple: 'rgb(128, 0, 128)',
  gray: 'rgb(128, 128, 128)',
  grey: 'rgb(128, 128, 128)',
  silver: 'rgb(192, 192, 192)',
  maroon: 'rgb(128, 0, 0)',
  navy: 'rgb(0, 0, 128)',
  olive: 'rgb(128, 128, 0)',
  teal: 'rgb(0, 128, 128)',
  orange: 'rgb(255, 165, 0)',
  windowtext: 'rgb(0, 0, 0)',
  window: 'rgb(255, 255, 255)',
}

export function isHtmlTable(bytes: Uint8Array): boolean {
  const prefix = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 4096))
  const start = prefix.replace(/^\uFEFF/, '').trimStart()
  if (!/^<(?:!doctype\s+html|html\b)/i.test(start)) return false
  if (bytes.length > LIMITS.htmlFileBytes) return true
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  return /<table\b/i.test(text)
}

export async function readHtmlWorkbook(
  bytes: Uint8Array,
  signal?: AbortSignal,
): Promise<Workbook> {
  throwIfAborted(signal)
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)
  if (bytes.length > LIMITS.htmlFileBytes) {
    overLimit('HTML file size', LIMITS.htmlFileBytes)
  }
  const text = decodeHtml(bytes)
  throwIfAborted(signal)
  // shortcut: the HTML part is parsed by DOMParser in one task, replace it with a
  // streaming table scanner when a large HTML export appears in the corpus.
  const document = new DOMParser().parseFromString(text, 'text/html')
  throwIfAborted(signal)
  const tables = [...document.querySelectorAll('table')].filter(
    (table) => table.parentElement?.closest('table') == null,
  )
  if (tables.length === 0) {
    throw new WorkbookError('This file is HTML without a table, not a workbook.')
  }
  if (tables.length > LIMITS.sheets) overLimit('sheet', LIMITS.sheets)

  const styles: ResolvedStyle[] = []
  const styleIndexes = new Map<string, number>()
  const intern = (style: ResolvedStyle): number => {
    const key = JSON.stringify(style)
    const existing = styleIndexes.get(key)
    if (existing !== undefined) return existing
    const index = styles.length
    styles.push(style)
    styleIndexes.set(key, index)
    return index
  }

  const sheetNames = readSheetNames(text)
  const hiddenGridlines = /<x:DoNotDisplayGridlines\b/i.test(text)
  const css = readStyleSheet(document)

  const sheets: Sheet[] = []
  const check = createYielder(signal)
  for (const [index, table] of tables.entries()) {
    const pause = check()
    if (pause) await pause
    sheets.push(
      await readTable(
        table,
        sheetNames[index] ?? `Sheet${index + 1}`,
        css,
        intern,
        !hiddenGridlines,
        signal,
      ),
    )
  }
  throwIfAborted(signal)

  return { sheets, styles, date1904: false }
}

function decodeHtml(bytes: Uint8Array): string {
  const prefix = new TextDecoder('windows-1252').decode(bytes.subarray(0, 2048))
  const charset = /charset\s*=\s*["']?([a-z0-9_-]+)/i.exec(prefix)?.[1]?.toLowerCase()
  const encoding = charset === 'utf-8' || charset === 'utf8' ? 'utf-8' : 'windows-1252'
  return new TextDecoder(encoding).decode(bytes)
}

function readSheetNames(text: string): string[] {
  const names: string[] = []
  const pattern = /<x:ExcelWorksheet\b[^>]*>[\s\S]*?<x:Name>([\s\S]*?)<\/x:Name>/gi
  for (const match of text.matchAll(pattern)) {
    names.push(decodeEntities(match[1].trim()))
  }
  return names
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function readStyleSheet(document: Document): StyleSheet {
  const classes = new Map<string, Declarations>()
  const tags = new Map<string, Declarations>()
  for (const style of document.querySelectorAll('style')) {
    const css = (style.textContent ?? '')
      .replace(/<!--|-->/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
    const rule = /([^{}]+)\{([^{}]*)\}/g
    let match: RegExpExecArray | null
    while ((match = rule.exec(css)) != null) {
      const declarations = parseDeclarations(match[2])
      for (const raw of match[1].split(',')) {
        const selector = raw.trim().toLowerCase()
        if (/^\.[a-z0-9_-]+$/i.test(selector)) {
          merge(classes, selector.slice(1), declarations)
        } else if (/^[a-z][a-z0-9]*$/.test(selector) || selector === 'a:link') {
          const tag = selector.startsWith('a:') ? 'a' : selector
          merge(tags, tag, declarations)
        }
      }
    }
  }
  return { classes, tags }
}

function merge(map: Map<string, Declarations>, key: string, declarations: Declarations): void {
  const combined = { ...(map.get(key) ?? {}), ...declarations }
  map.set(key, combined)
}

function parseDeclarations(style: string): Declarations {
  const out: Declarations = {}
  for (const part of style.split(';')) {
    const colon = part.indexOf(':')
    if (colon < 0) continue
    const name = part.slice(0, colon).trim().toLowerCase()
    const value = part.slice(colon + 1).trim()
    if (name && value) out[name] = value
  }
  return out
}

function classDeclarations(css: StyleSheet, name: string, seen = new Set<string>()): Declarations {
  if (seen.has(name)) return {}
  seen.add(name)
  const own = css.classes.get(name) ?? {}
  const parent = own['mso-style-parent']?.trim().replace(/^\./, '').replace(/^['"]|['"]$/g, '')
  const base = parent ? classDeclarations(css, parent, seen) : {}
  return { ...base, ...own }
}

function elementDeclarations(css: StyleSheet, element: Element): Declarations {
  const tag = element.tagName.toLowerCase()
  const out: Declarations = { ...(css.tags.get(tag) ?? {}) }
  const classNames = (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
  for (const name of classNames) {
    Object.assign(out, classDeclarations(css, name))
  }
  Object.assign(out, parseDeclarations(element.getAttribute('style') ?? ''))
  return out
}

function resolveStyle(declarations: Declarations): ResolvedStyle {
  const style: ResolvedStyle = { ...DEFAULT_STYLE }
  for (const [property, raw] of Object.entries(declarations)) {
    switch (property) {
      case 'color': {
        const colour = cssColour(raw)
        if (colour) style.color = colour
        break
      }
      case 'background':
      case 'background-color': {
        const colour = backgroundColour(raw)
        if (colour) style.fill = colour
        else if (/^(?:none|transparent|auto)\b/i.test(raw.trim())) style.fill = null
        break
      }
      case 'font-family': {
        const family = raw.split(',')[0].trim().replace(/^['"]|['"]$/g, '')
        if (family) style.family = family
        break
      }
      case 'font-size': {
        const size = lengthInPoints(raw)
        if (size != null && size > 0) style.size = size
        break
      }
      case 'font-weight':
        style.bold = /^bold$/i.test(raw) || Number(raw) >= 600
        break
      case 'font-style':
        style.italic = /italic|oblique/i.test(raw)
        break
      case 'text-decoration': {
        if (/none/i.test(raw)) {
          style.underline = false
          style.strike = false
        }
        if (/underline/i.test(raw)) style.underline = true
        if (/line-through/i.test(raw)) style.strike = true
        break
      }
      case 'text-align': {
        const value = raw.toLowerCase()
        if (value === 'left' || value === 'center' || value === 'right') style.align = value
        else if (value === 'general') style.align = null
        break
      }
      case 'vertical-align': {
        const value = raw.toLowerCase()
        if (value === 'top') style.valign = 'top'
        else if (value === 'middle') style.valign = 'middle'
        else if (value === 'bottom' || value === 'baseline') style.valign = 'bottom'
        break
      }
      case 'white-space':
        style.wrap = !/nowrap/i.test(raw)
        break
      case 'mso-rotate': {
        const angle = Number(raw.replace(/[^\d.-]/g, ''))
        if (Number.isFinite(angle)) style.rotation = angle
        break
      }
      default:
        break
    }
  }
  return style
}

function backgroundColour(raw: string): string | null {
  const direct = cssColour(raw)
  if (direct) return direct
  for (const token of raw.trim().split(/\s+/)) {
    const colour = cssColour(token)
    if (colour) return colour
  }
  return null
}

function cssColour(raw: string): string | null {
  const value = raw.trim().toLowerCase()
  if (NAMED_COLOURS[value]) return NAMED_COLOURS[value]
  if (value.startsWith('#')) {
    let hex = value.slice(1)
    if (hex.length === 3) hex = [...hex].map((character) => character + character).join('')
    if (/^[0-9a-f]{6}$/.test(hex)) {
      return `rgb(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)})`
    }
    return null
  }
  const rgb = /^rgba?\(([^)]+)\)$/.exec(value.replace(/\s+/g, ''))
  if (rgb) {
    const parts = rgb[1].split(',').map((part) => Number(part.trim()))
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
      return `rgb(${Math.round(parts[0])}, ${Math.round(parts[1])}, ${Math.round(parts[2])})`
    }
  }
  return null
}

function lengthInPoints(raw: string): number | null {
  const match = /^(-?[\d.]+)\s*(pt|px)?$/i.exec(raw.trim())
  if (!match) return null
  const value = Number(match[1])
  if (!Number.isFinite(value)) return null
  return match[2]?.toLowerCase() === 'px' ? value * 0.75 : value
}

async function readTable(
  table: Element,
  name: string,
  css: StyleSheet,
  intern: (style: ResolvedStyle) => number,
  gridlines: boolean,
  signal?: AbortSignal,
): Promise<Sheet> {
  const check = createYielder(signal)
  const cells = new Map<string, Cell>()
  const merges: MergeRange[] = []
  const hiddenRows: number[] = []
  const hiddenColumns: number[] = []
  const rowHeights = new Map<number, number>()
  const columnWidths = new Map<number, number>()

  const tdBase = css.tags.get('td') ?? {}
  intern(resolveStyle(tdBase))
  const occupied = new Map<number, Set<number>>()
  let rowCount = 0
  let columnCount = 0
  let count = 0

  let col = 0
  for (const element of [...table.querySelectorAll('col')].filter(
    (candidate) => candidate.parentElement?.closest('table') === table,
  )) {
    const span = positiveInteger(element.getAttribute('span'))
    const declarations = elementDeclarations(css, element)
    const styleWidth = lengthInPoints(declarations['width'] ?? '')
    const width = styleWidth != null ? Math.round(styleWidth * (4 / 3)) : Number(element.getAttribute('width'))
    if (col + span > LIMITS.columns) overLimit('column', LIMITS.columns)
    for (let index = 0; index < span; index += 1) {
      col += 1
      if (Number.isFinite(width) && width > 0) columnWidths.set(col, Math.round(width))
      if ((declarations['display'] ?? '').toLowerCase() === 'none') hiddenColumns.push(col)
    }
  }

  const rows = [...table.querySelectorAll('tr')].filter(
    (candidate) => candidate.parentElement?.closest('table') === table,
  )
  let rowIndex = 0
  for (const tr of rows) {
    const rowPause = check()
    if (rowPause) await rowPause
    rowIndex += 1
    if (rowIndex > LIMITS.rows) overLimit('row', LIMITS.rows)
    rowCount = Math.max(rowCount, rowIndex)

    const rowDeclarations = elementDeclarations(css, tr)
    const height =
      lengthInPoints(rowDeclarations['height'] ?? '') ??
      (Number(tr.getAttribute('height')) > 0 ? Number(tr.getAttribute('height')) * 0.75 : null)
    if (height != null && height > 0) rowHeights.set(rowIndex, Math.round(height * (4 / 3)))
    const hidden = (rowDeclarations['display'] ?? '').toLowerCase() === 'none'
    if (hidden) hiddenRows.push(rowIndex)

    let columnIndex = 0
    for (const td of [...tr.children].filter((child) => /^(td|th)$/i.test(child.tagName))) {
      const cellPause = check()
      if (cellPause) await cellPause
      while (occupied.get(rowIndex)?.has(columnIndex)) columnIndex += 1
      const colspan = positiveInteger(td.getAttribute('colspan'))
      const rowspan = positiveInteger(td.getAttribute('rowspan'))
      const start = columnIndex
      columnIndex += colspan
      if (columnIndex > LIMITS.columns) overLimit('column', LIMITS.columns)
      if (rowIndex + rowspan - 1 > LIMITS.rows) overLimit('row', LIMITS.rows)
      if (count + colspan * rowspan > LIMITS.cellsPerSheet) {
        overLimit('cell', LIMITS.cellsPerSheet)
      }
      count += colspan * rowspan
      columnCount = Math.max(columnCount, columnIndex)

      if (colspan > 1 || rowspan > 1) {
        merges.push({
          r1: rowIndex,
          c1: start + 1,
          r2: rowIndex + rowspan - 1,
          c2: start + colspan,
        })
      }
      for (let r = rowIndex; r < rowIndex + rowspan; r += 1) {
        const set = occupied.get(r) ?? new Set<number>()
        for (let c = start; c < start + colspan; c += 1) set.add(c)
        occupied.set(r, set)
      }

      const cellDeclarations = {
        ...tdBase,
        ...rowDeclarations,
        ...elementDeclarations(css, td),
      }
      const content = readCellContent(td, css)
      if (content.link) Object.assign(cellDeclarations, css.tags.get('a') ?? {})
      if (content.inner) Object.assign(cellDeclarations, content.inner)
      const style = intern(resolveStyle(cellDeclarations))

      const merge = colspan > 1 || rowspan > 1
      if (content.text !== '' || merge || style !== 0) {
        cells.set(cellKey(rowIndex, start + 1), {
          type: 'text',
          value: content.text,
          display: content.text,
          style,
          ...(content.link ? { link: content.link } : {}),
        })
      }

      if (colspan > 1) {
        for (let c = start + 1; c < start + colspan; c += 1) {
          if (c + 1 > columnCount) columnCount = c + 1
        }
      }
      if (rowspan > 1) rowCount = Math.max(rowCount, rowIndex + rowspan - 1)
    }
  }

  rowCount = Math.min(Math.max(rowCount, DEFAULT_ROWS), LIMITS.rows)
  columnCount = Math.min(Math.max(columnCount, DEFAULT_COLUMNS), LIMITS.columns)
  const filter = tableAutoFilter(table)
  const clampedFilter = filter ? clampRange(filter, rowCount, columnCount) : null

  return {
    name,
    part: '',
    hidden: false,
    rowCount,
    columnCount,
    columnWidths: fill(columnWidths, columnCount, DEFAULT_COLUMN),
    rowHeights: fill(rowHeights, rowCount, DEFAULT_ROW),
    cells,
    merges,
    frozen: { rows: 0, columns: 0 },
    hiddenRows,
    hiddenColumns,
    images: [],
    conditional: [],
    charts: [],
    shapes: [],
    skippedShapes: 0,
    painted: new Map(),
    tabColor: null,
    protected: false,
    gridlines,
    zoom: 1,
    tables: [],
    ...(clampedFilter ? { autoFilters: [clampedFilter] } : {}),
  }
}

function tableAutoFilter(table: Element): MergeRange | undefined {
  const header = table.querySelector('tr')
  if (!header) return undefined

  let reference: string | undefined
  let filterHeader = false
  for (const cell of [...header.children].filter((child) => /^(td|th)$/i.test(child.tagName))) {
    for (const attribute of [...cell.attributes]) {
      const name = attribute.name.toLowerCase()
      if (name === 'x:autofilterrange') reference = attribute.value
      if (name === 'x:autofilter') filterHeader = true
    }
  }
  if (!filterHeader || !reference) return undefined

  const [from, to] = reference.split(':')
  const start = filterCorner(from)
  const end = filterCorner(to ?? from)
  if (!start || !end) return undefined
  return {
    r1: Math.min(start.row, end.row),
    c1: Math.min(start.column, end.column),
    r2: Math.max(start.row, end.row),
    c2: Math.max(start.column, end.column),
  }
}

function filterCorner(reference: string | undefined): { row: number; column: number } | null {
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

function readCellContent(
  td: Element,
  css: StyleSheet,
): { text: string; link?: string; inner?: Declarations } {
  let link: string | undefined
  for (const anchor of td.querySelectorAll('a[href]')) {
    const target = safeLink(anchor.getAttribute('href'))
    if (target) {
      link = target
      break
    }
  }
  const normalized = textOf(td)

  let inner: Declarations | undefined
  if (normalized !== '') {
    for (const element of td.querySelectorAll('[style], [class]')) {
      if (textOf(element) !== normalized) continue
      const declarations = elementDeclarations(css, element)
      if (Object.keys(declarations).length > 0) inner = declarations
    }
  }

  return { text: normalized, link, inner }
}

function textOf(root: Element): string {
  let text = ''
  const stack: Node[] = [...root.childNodes].reverse()
  while (stack.length > 0) {
    const node = stack.pop()!
    if (node.nodeType === 3) {
      text += (node.nodeValue ?? '').replace(/\s+/g, ' ')
      continue
    }
    if (node.nodeType !== 1) continue
    const element = node as Element
    const tag = element.tagName.toLowerCase()
    if (tag === 'br') {
      text += '\n'
      continue
    }
    if (tag === 'script' || tag === 'style') continue
    const style = (element.getAttribute('style') ?? '').replace(/\s+/g, '').toLowerCase()
    if (style.includes('visibility:hidden') || style.includes('display:none')) continue
    for (let index = element.childNodes.length - 1; index >= 0; index -= 1) {
      stack.push(element.childNodes[index])
    }
  }
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t\r\f]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()
}

function positiveInteger(value: string | null): number {
  const number = Math.floor(Number(value))
  return Number.isFinite(number) && number > 1 ? number : 1
}

function fill(sized: Map<number, number>, count: number, fallback: number): number[] {
  const out = new Array<number>(count + 1).fill(fallback)
  for (const [index, value] of sized) if (index <= count) out[index] = value
  return out
}

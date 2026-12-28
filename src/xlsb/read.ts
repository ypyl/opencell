import { createYielder, throwIfAborted } from '../cooperative'
import { LIMITS, WorkbookError, notAWorkbook, overLimit } from '../limits'
import { formatCell } from '../number/format'
import { fontStack, lineHeightFor, DEFAULT_STYLE, type ResolvedStyle } from '../model/style'
import {
  cellKey,
  clampRange,
  sameRange,
  type Cell,
  type CellComment,
  type MergeRange,
  type Sheet,
  type TextRun,
  type Workbook,
} from '../model/types'
import { columnWidthPixels } from '../model/metrics'
import { readZip, type Zip } from '../zip/zip'
import { DEFAULT_THEME, readThemeColors, type ThemeScheme } from '../xlsx/theme'
import { relationshipsOf } from '../xlsx/drawing'
import { resolveReferences, resolveScales } from '../xlsx/conditional'
import { readImages } from '../xlsx/images'
import { readCharts } from '../xlsx/charts'
import { readShapes } from '../xlsx/shapes'
import { placeCharts, placeImages, placeShapes } from '../xlsx/place'
import { internalTarget, safeLink } from '../xlsx/links'
import { parseXmlDocument } from '../xlsx/xml'
import { BiffRecordCursor } from './record'
import { XlsbConditional } from './conditional'
import { readBinaryColor } from './fragments'
import { BinaryReader } from './reader'
import { NO_STYLES, readXlsbStyles, type RunFont, type XlsbStyles } from './styles'
import { readXlsbTables } from './tables'

/** Reads from an `.xlsb` package; the format is chosen from the bytes. */
export type ReadOptions = {
  measureText?: (text: string, sizePx: number, bold: boolean, family?: string | null) => number
  signal?: AbortSignal
}

const DEFAULT_ROWS = 100
const DEFAULT_COLUMNS = 26
const DEFAULT_ROW_PX = 24
const DEFAULT_COLUMN_CHARS = 8.43

const BRT_ROW_HDR = 0x0000
const BRT_COL_INFO = 0x003c
const BRT_BEGIN_WS_VIEW = 0x0089
const BRT_WS_PROP = 0x0093
const BRT_PANE = 0x0097
const BRT_WB_PROP = 0x0099
const BRT_BOOK_VIEW = 0x009e
const BRT_BUNDLE_SH = 0x009c
const BRT_BEGIN_SST = 0x009f
const BRT_END_SST = 0x00a0
const BRT_BEGIN_AFILTER = 0x00a1
const BRT_MERGE_CELL = 0x00b0
const BRT_END_BOOK = 0x0084
const BRT_END_SHEET = 0x0082
const BRT_SHEET_PROTECTION = 0x0217
const BRT_SST_ITEM = 0x0013
const BRT_HLINK = 0x01ee
const BRT_COMMENT_AUTHOR = 0x0278
const BRT_BEGIN_COMMENT = 0x027b
const BRT_COMMENT_TEXT = 0x027d

const CELL_BLANK = 0x0001
const CELL_RK = 0x0002
const CELL_ERROR = 0x0003
const CELL_BOOL = 0x0004
const CELL_REAL = 0x0005
const CELL_ST = 0x0006
const CELL_ISST = 0x0007
const FMLA_STRING = 0x0008
const FMLA_NUM = 0x0009
const FMLA_BOOL = 0x000a
const FMLA_ERROR = 0x000b
const SHORT_BLANK = 0x000c
const SHORT_RK = 0x000d
const SHORT_ERROR = 0x000e
const SHORT_BOOL = 0x000f
const SHORT_REAL = 0x0010
const SHORT_ST = 0x0011
const SHORT_ISST = 0x0012
const CELL_RSTRING = 0x003e

export async function readXlsb(
  bytes: Uint8Array,
  options: ReadOptions = {},
): Promise<Workbook> {
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)
  throwIfAborted(options.signal)

  const zip = readZip(bytes)
  if (!zip.entries.has('xl/workbook.bin')) notAWorkbook('it has no binary workbook part')
  const meta = readWorkbookMeta(await zip.read('xl/workbook.bin'))
  throwIfAborted(options.signal)

  if (meta.sheets.length === 0) notAWorkbook('it has no sheets')
  if (meta.sheets.length > LIMITS.sheets) overLimit('sheet', LIMITS.sheets)

  const relationships = await relationshipsOf(zip, 'xl/workbook.bin')
  const theme = await readTheme(zip)
  const styles =
    zip.entries.has('xl/styles.bin')
      ? readXlsbStyles(await zip.read('xl/styles.bin'), theme)
      : NO_STYLES
  const strings = sharedStrings(zip, styles, options.signal)
  throwIfAborted(options.signal)

  const sheets: Sheet[] = []
  let activeSheet: number | undefined
  let nodeIndex = -1
  for (const entry of meta.sheets) {
    nodeIndex += 1
    if (!entry.relId) continue
    const target = relationships.get(entry.relId)
    if (!target) notAWorkbook(`sheet ${entry.name} has no part`)
    const sheet = await readSheet(
      zip,
      target,
      entry.name,
      entry.hidden,
      strings,
      styles,
      meta.date1904,
      theme,
      options.measureText ?? defaultMeasure,
      options.signal,
    )
    sheets.push(sheet)
    if (nodeIndex === meta.activeTab) activeSheet = sheets.length - 1
  }

  if (sheets.length === 0) notAWorkbook('it has no sheets')
  resolveReferences(sheets)
  throwIfAborted(options.signal)

  const visible = new Map(
    sheets.filter((sheet) => !sheet.hidden).map((sheet) => [sheet.name.toLowerCase(), sheet]),
  )
  for (const sheet of sheets) {
    for (const cell of sheet.cells.values()) {
      const target = cell.internalLink
      if (!target) continue
      const destination = visible.get(target.sheet.toLowerCase())
      if (
        !destination ||
        target.row < 1 ||
        target.column < 1 ||
        target.row > destination.rowCount ||
        target.column > destination.columnCount
      ) {
        delete cell.internalLink
        continue
      }
      cell.internalLink = { sheet: destination.name, row: target.row, column: target.column }
    }
  }

  return {
    sheets,
    styles: styles.list,
    date1904: meta.date1904,
    ...(activeSheet !== undefined ? { activeSheet } : {}),
  }
}

type SheetMeta = { name: string; relId: string; hidden: boolean }
type WorkbookMeta = { date1904: boolean; activeTab: number | null; sheets: SheetMeta[] }

function readWorkbookMeta(bytes: Uint8Array): WorkbookMeta {
  const cursor = new BiffRecordCursor(bytes)
  let date1904 = false
  let activeTab: number | null = null
  const sheets: SheetMeta[] = []

  for (let record = cursor.next(); record; record = cursor.next()) {
    const { id, data } = record
    if (id === BRT_WB_PROP && data.length >= 4) {
      const flags = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0, true)
      date1904 = (flags & 0x01) !== 0
    } else if (id === BRT_BOOK_VIEW && data.length >= 28) {
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
      const tab = view.getUint32(24, true)
      activeTab = tab === 0xffffffff ? null : tab
    } else if (id === BRT_BUNDLE_SH) {
      sheets.push(readBundleSh(data))
    } else if (id === BRT_END_BOOK) {
      break
    }
  }

  return { date1904, activeTab, sheets }
}

function readBundleSh(data: Uint8Array): SheetMeta {
  const parse = (legacyExtra: boolean): SheetMeta | null => {
    try {
      const reader = new BinaryReader(data)
      const state = reader.u32()
      if (legacyExtra) reader.u32()
      reader.u32()
      const relId = reader.nullableWideString()
      const name = reader.wideString()
      if (!name || reader.remaining !== 0) return null
      return { name, relId, hidden: state === 1 || state === 2 }
    } catch {
      return null
    }
  }
  const parsed = parse(false) ?? parse(true)
  if (!parsed) notAWorkbook('one of its sheet entries is malformed')
  return parsed
}

async function readTheme(zip: Zip): Promise<ThemeScheme> {
  if (!zip.entries.has('xl/theme/theme1.xml')) return DEFAULT_THEME
  try {
    const xml = new TextDecoder().decode(await zip.read('xl/theme/theme1.xml'))
    const document = parseXmlDocument(xml, () => {
      throw new Error('a theme part is not valid XML')
    })
    return readThemeColors(document) ?? DEFAULT_THEME
  } catch (cause) {
    if (cause instanceof WorkbookError) throw cause
    return DEFAULT_THEME
  }
}

type Shared = { text: string; runs: TextRun[] | null }

function sharedStrings(
  zip: Zip,
  styles: XlsbStyles,
  signal: AbortSignal | undefined,
): () => Promise<Shared[]> {
  let loaded: Shared[] | null = null
  return async () => {
    if (loaded) return loaded
    if (!zip.entries.has('xl/sharedStrings.bin')) {
      loaded = []
      return loaded
    }
    const bytes = await zip.read('xl/sharedStrings.bin')
    throwIfAborted(signal)
    const cursor = new BiffRecordCursor(bytes)
    const table: Shared[] = []
    const check = createYielder(signal)
    for (let record = cursor.next(); record; record = cursor.next()) {
      const { id, data } = record
      if (id === BRT_BEGIN_SST) {
        const reader = new BinaryReader(data)
        reader.u32()
        const unique = reader.u32()
        if (unique > LIMITS.sharedStrings) overLimit('shared string', LIMITS.sharedStrings)
      } else if (id === BRT_SST_ITEM) {
        if (table.length >= LIMITS.sharedStrings) {
          overLimit('shared string', LIMITS.sharedStrings)
        }
        const reader = new BinaryReader(data)
        table.push(richText(reader.richString(), styles.fonts))
        const pause = check()
        if (pause) await pause
      } else if (id === BRT_END_SST) {
        break
      }
    }
    loaded = table
    return loaded
  }
}

function richText(
  value: { text: string; runs: { ich: number; ifnt: number }[] },
  fonts: RunFont[],
): Shared {
  const { text, runs } = value
  if (runs.length < 2) return { text, runs: null }

  let previous = -1
  for (const run of runs) {
    if (run.ich <= previous || run.ich >= text.length) return { text, runs: null }
    previous = run.ich
  }

  const segments: TextRun[] = []
  if (runs[0]!.ich > 0) segments.push({ text: text.slice(0, runs[0]!.ich) })
  for (let index = 0; index < runs.length; index += 1) {
    const run = runs[index]!
    const end = runs[index + 1]?.ich ?? text.length
    const runText = text.slice(run.ich, end)
    const font = fonts[run.ifnt]
    segments.push(
      font
        ? {
            text: runText,
            bold: font.bold,
            italic: font.italic,
            underline: font.underline,
            strike: font.strike,
            size: font.size,
            color: font.color,
          }
        : { text: runText },
    )
  }
  return { text, runs: segments.length > 1 ? segments : null }
}

async function readSheet(
  zip: Zip,
  part: string,
  name: string,
  hidden: boolean,
  strings: () => Promise<Shared[]>,
  styles: XlsbStyles,
  date1904: boolean,
  theme: ThemeScheme,
  measureText: (text: string, sizePx: number, bold: boolean, family?: string | null) => number,
  signal: AbortSignal | undefined,
): Promise<Sheet> {
  const bytes = await zip.read(part)
  throwIfAborted(signal)
  const shared = await strings()
  const cursor = new BiffRecordCursor(bytes)
  const check = createYielder(signal)
  const cells = new Map<string, Cell>()
  const painted = new Map<string, number>()
  const columnWidths = new Map<number, number>()
  const rowHeights = new Map<number, number>()
  const hiddenRows = new Set<number>()
  const hiddenColumns = new Set<number>()
  const rawMerges: MergeRange[] = []
  const rawFilters: MergeRange[] = []
  const rawLinks: RawLink[] = []
  const conditionalReader = new XlsbConditional(styles.fragments, theme)
  const sheetRelationships = await readSheetRelationships(zip, part)
  const defaultColumnPx = columnWidthPixels(DEFAULT_COLUMN_CHARS, styles.defaultFont)
  let rowCount = 0
  let columnCount = 0
  let count = 0
  let expandedColumns = 0
  let row = 0
  let previousColumn = 0
  let frozen = { rows: 0, columns: 0 }
  let gridlines = true
  let zoom = 1
  let protectedSheet = false
  let tabColor: string | null = null

  for (let record = cursor.next(); record; record = cursor.next()) {
    const { id, data } = record
    conditionalReader.handle(id, data)
    switch (id) {
      case BRT_ROW_HDR: {
        if (data.length < 12) notAWorkbook('one of its binary parts is truncated')
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
        const zeroRow = view.getUint32(0, true)
        row = zeroRow + 1
        if (row > LIMITS.rows) overLimit('row', LIMITS.rows)
        if (row > rowCount) rowCount = row
        previousColumn = 0
        const heightTwips = view.getUint16(8, true)
        const flags = data[11] ?? 0
        if ((flags & 0x10) !== 0) hiddenRows.add(row)
        if ((flags & 0x20) !== 0 && heightTwips > 0) {
          rowHeights.set(row, Math.round((heightTwips / 20) * (4 / 3)))
        }
        break
      }
      case BRT_COL_INFO: {
        if (data.length < 18) notAWorkbook('one of its binary parts is truncated')
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
        const first = view.getUint32(0, true)
        const last = view.getUint32(4, true)
        const coldx = view.getUint32(8, true)
        const flags = view.getUint16(16, true)
        const firstColumn = Math.max(0, first)
        const lastColumn = Math.min(LIMITS.columns - 1, last)
        if (firstColumn > lastColumn) break
        const span = lastColumn - firstColumn + 1
        expandedColumns += span
        if (expandedColumns > LIMITS.cellsPerSheet) {
          overLimit('cell', LIMITS.cellsPerSheet)
        }
        const chars = coldx / 256
        const pixels = columnWidthPixels(chars, styles.defaultFont)
        const hiddenColumn = (flags & 0x01) !== 0
        for (let column = firstColumn; column <= lastColumn; column += 1) {
          const index = column + 1
          if (hiddenColumn) hiddenColumns.add(index)
          else if (chars > 0) columnWidths.set(index, pixels)
        }
        break
      }
      case BRT_BEGIN_WS_VIEW: {
        if (data.length >= 20) {
          const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
          const flags = view.getUint16(0, true)
          if ((flags & 0x04) === 0) gridlines = false
          const scale = view.getUint16(18, true)
          if (scale > 0) zoom = Math.min(4, Math.max(0.1, scale / 100))
        }
        break
      }
      case BRT_PANE: {
        if (data.length >= 29) {
          const flags = data[28] ?? 0
          if ((flags & 0x03) !== 0) {
            const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
            const rows = Math.floor(view.getFloat64(0, true))
            const columns = Math.floor(view.getFloat64(8, true))
            frozen = {
              rows: Number.isFinite(rows) ? Math.min(LIMITS.rows, Math.max(0, rows)) : 0,
              columns: Number.isFinite(columns) ? Math.min(LIMITS.columns, Math.max(0, columns)) : 0,
            }
          }
        }
        break
      }
      case BRT_WS_PROP: {
        if (data.length >= 11) tabColor = readBinaryColor(data, 3, theme)
        break
      }
      case BRT_SHEET_PROTECTION: {
        if (data.length >= 6) {
          const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
          protectedSheet = view.getUint32(2, true) !== 0
        }
        break
      }
      case BRT_MERGE_CELL: {
        if (data.length >= 16) {
          const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
          rawMerges.push({
            r1: view.getUint32(0, true) + 1,
            r2: view.getUint32(4, true) + 1,
            c1: view.getUint32(8, true) + 1,
            c2: view.getUint32(12, true) + 1,
          })
        }
        break
      }
      case BRT_BEGIN_AFILTER: {
        if (data.length >= 16) {
          const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
          rawFilters.push({
            r1: view.getUint32(0, true) + 1,
            r2: view.getUint32(4, true) + 1,
            c1: view.getUint32(8, true) + 1,
            c2: view.getUint32(12, true) + 1,
          })
        }
        break
      }
      case BRT_HLINK: {
        const link = readHyperlink(data)
        if (link) rawLinks.push(link)
        break
      }
      case CELL_BLANK:
      case CELL_RK:
      case CELL_ERROR:
      case CELL_BOOL:
      case CELL_REAL:
      case CELL_ST:
      case CELL_ISST:
      case FMLA_STRING:
      case FMLA_NUM:
      case FMLA_BOOL:
      case FMLA_ERROR:
      case SHORT_BLANK:
      case SHORT_RK:
      case SHORT_ERROR:
      case SHORT_BOOL:
      case SHORT_REAL:
      case SHORT_ST:
      case SHORT_ISST:
      case CELL_RSTRING: {
        if (row < 1) notAWorkbook('a cell appears before its row')
        const short = id >= SHORT_BLANK && id <= SHORT_ISST
        const base = short ? 4 : 8
        if (data.length < base) notAWorkbook('one of its binary parts is truncated')
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
        let columnIndex: number
        let styleRef: number
        if (short) {
          styleRef = view.getUint16(0, true) | ((data[2] ?? 0) << 16)
          columnIndex = previousColumn + 1
        } else {
          const col = view.getUint32(0, true)
          columnIndex = col === 0xffffffff ? previousColumn + 1 : col
          styleRef = view.getUint16(4, true) | ((data[6] ?? 0) << 16)
        }
        previousColumn = columnIndex
        const column = columnIndex + 1
        if (column > LIMITS.columns) overLimit('column', LIMITS.columns)
        if (column > columnCount) columnCount = column
        if (row > rowCount) rowCount = row
        count += 1
        if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)

        const styleIndex = styles.forCell(styleRef)
        const key = cellKey(row, column)
        const assembled = decodeCell(
          id,
          data,
          base,
          styleIndex,
          styles,
          date1904,
          shared,
        )
        if (assembled) {
          cells.set(key, assembled.cell)
          if (assembled.wrapped || assembled.cell.display.includes('\n')) {
            const style = styles.list[styleIndex] ?? DEFAULT_STYLE
            const width = columnWidths.get(column) ?? defaultColumnPx
            growRow(rowHeights, row, assembled.cell.display, width, style, measureText)
          }
        } else if (styleRef !== 0) {
          painted.set(key, styleIndex)
        }
        break
      }
      case BRT_END_SHEET:
        break
      default:
        break
    }
    const pause = check()
    if (pause) await pause
  }

  throwIfAborted(signal)

  const finalColumnCount = Math.min(
    LIMITS.columns,
    Math.max(DEFAULT_COLUMNS, columnCount, maxKey(columnWidths)),
  )
  const finalRowCount = Math.min(
    LIMITS.rows,
    Math.max(DEFAULT_ROWS, rowCount, maxKey(rowHeights)),
  )
  const merges: MergeRange[] = []
  for (const merge of rawMerges) {
    const r2 = Math.min(merge.r2, finalRowCount)
    const c2 = Math.min(merge.c2, finalColumnCount)
    if (merge.r1 > r2 || merge.c1 > c2) continue
    if ((r2 - merge.r1 + 1) * (c2 - merge.c1 + 1) > LIMITS.cellsPerSheet) {
      overLimit('cell', LIMITS.cellsPerSheet)
    }
    if (merge.r1 === r2 && merge.c1 === c2) continue
    merges.push({ r1: merge.r1, c1: merge.c1, r2, c2 })
  }
  const autoFilters: MergeRange[] = []
  const addFilter = (range: MergeRange) => {
    const clamped = clampRange(range, finalRowCount, finalColumnCount)
    if (clamped && !autoFilters.some((existing) => sameRange(existing, clamped))) {
      autoFilters.push(clamped)
    }
  }
  for (const filter of rawFilters) addFilter(filter)

  const columnPixels = fillWidths(columnWidths, finalColumnCount, defaultColumnPx)
  const rowPixels = fillWidths(rowHeights, finalRowCount, DEFAULT_ROW_PX)

  for (const link of rawLinks) {
    if (link.row < 1 || link.column < 1 || link.row > finalRowCount || link.column > finalColumnCount) {
      continue
    }
    const cell = cells.get(cellKey(link.row, link.column))
    if (!cell) continue
    if (link.relId) {
      const relationship = sheetRelationships.get(link.relId)
      if (!relationship) continue
      const target = link.location
        ? `${relationship.target}${relationship.target.includes('#') ? '' : '#'}${link.location}`
        : relationship.target
      const url = safeLink(target)
      if (url) cell.link = url
    } else if (link.location) {
      const location = link.location.startsWith('#') ? link.location.slice(1) : link.location
      const internal = internalTarget(location)
      if (internal) cell.internalLink = internal
    }
  }
  const comments = await readBinaryComments(zip, part, sheetRelationships)
  const images = placeImages(await readImages(zip, part), columnPixels, rowPixels)
  const charts = placeCharts(await readCharts(zip, part, theme), columnPixels, rowPixels)
  const shapesRead = await readShapes(zip, part, theme)
  const shapes = placeShapes(shapesRead.shapes, columnPixels, rowPixels)
  const conditional = resolveScales(
    conditionalReader.rules(finalRowCount, finalColumnCount),
    cells,
    date1904,
  )
  const tables = await readXlsbTables(zip, part, styles, theme)
  for (const table of tables) {
    if (table.autoFilter) addFilter(table.autoFilter)
  }

  const sheet: Sheet = {
    name,
    part: '',
    hidden,
    rowCount: finalRowCount,
    columnCount: finalColumnCount,
    columnWidths: columnPixels,
    rowHeights: rowPixels,
    cells,
    merges,
    frozen,
    hiddenRows: [...hiddenRows],
    hiddenColumns: [...hiddenColumns],
    images,
    conditional,
    charts,
    shapes,
    skippedShapes: shapesRead.skipped,
    painted,
    tabColor,
    protected: protectedSheet,
    gridlines,
    zoom,
    tables,
    ...(autoFilters.length > 0 ? { autoFilters } : {}),
    ...(comments.size > 0 ? { comments } : {}),
  }
  return sheet
}

type RawLink = {
  row: number
  column: number
  relId: string
  location: string
}

function readHyperlink(data: Uint8Array): RawLink | null {
  try {
    const reader = new BinaryReader(data)
    const row = reader.u32() + 1
    reader.u32()
    const column = reader.u32() + 1
    reader.u32()
    const relId = reader.nullableWideString()
    const location = reader.wideString()
    return { row, column, relId, location }
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') throw cause
    return null
  }
}

type SheetRelationship = { target: string; type: string }

async function readSheetRelationships(
  zip: Zip,
  part: string,
): Promise<Map<string, SheetRelationship>> {
  const map = new Map<string, SheetRelationship>()
  const directory = part.slice(0, part.lastIndexOf('/'))
  const name = part.slice(part.lastIndexOf('/') + 1)
  const relsPart = `${directory}/_rels/${name}.rels`
  if (!zip.entries.has(relsPart)) return map
  try {
    const xml = new TextDecoder().decode(await zip.read(relsPart))
    const document = parseXmlDocument(xml, () => {
      throw new Error('a sheet relationship part is not valid XML')
    })
    for (const node of [...document.getElementsByTagName('*')]) {
      if (node.localName !== 'Relationship') continue
      const id = node.getAttribute('Id')
      const target = node.getAttribute('Target')
      const type = node.getAttribute('Type')
      if (id && target && type) map.set(id, { target, type })
    }
    return map
  } catch (cause) {
    if (cause instanceof WorkbookError) {
      if (cause.message.includes('external entity')) throw cause
      return map
    }
    return map
  }
}

function resolveCommentPart(directory: string, target: string): string | null {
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

async function readBinaryComments(
  zip: Zip,
  sheetPart: string,
  relationships: Map<string, SheetRelationship>,
): Promise<Map<string, CellComment>> {
  const comments = new Map<string, CellComment>()
  try {
    const relationship = [...relationships.values()].find((entry) =>
      entry.type.replace(/\/$/, '').endsWith('/comments'),
    )
    if (!relationship) return comments
    const directory = sheetPart.slice(0, sheetPart.lastIndexOf('/'))
    const target = resolveCommentPart(directory, relationship.target)
    if (!target || !zip.entries.has(target)) return comments
    const bytes = await zip.read(target)
    const cursor = new BiffRecordCursor(bytes)
    const authors: string[] = []
    let current: { row: number; column: number; author: string | null } | null = null
    for (let record = cursor.next(); record; record = cursor.next()) {
      const { id, data } = record
      if (id === BRT_COMMENT_AUTHOR) {
        authors.push(new BinaryReader(data).wideString())
      } else if (id === BRT_BEGIN_COMMENT) {
        const reader = new BinaryReader(data)
        const authorIndex = reader.u32()
        const row = reader.u32() + 1
        reader.u32()
        const column = reader.u32() + 1
        current = {
          row,
          column,
          author: authors[authorIndex]?.trim() || null,
        }
      } else if (id === BRT_COMMENT_TEXT && current) {
        const text = new BinaryReader(data).richString().text.trim()
        if (text) {
          comments.set(cellKey(current.row, current.column), { text, author: current.author })
        }
        current = null
      }
    }
    return comments
  } catch {
    return new Map()
  }
}

type Assembled = { cell: Cell; wrapped: boolean }

function decodeCell(
  id: number,
  data: Uint8Array,
  base: number,
  styleIndex: number,
  styles: XlsbStyles,
  date1904: boolean,
  shared: Shared[],
): Assembled | null {
  const style = styles.list[styleIndex] ?? DEFAULT_STYLE
  const assemble = (
    type: Cell['type'],
    value: Cell['value'],
    raw: string,
    formula = false,
    runs?: TextRun[],
  ): Assembled => {
    const formatted = formatCell(value, style.numFmt, { date1904 })
    const cell: Cell = {
      type,
      value,
      display: formatted?.display ?? raw,
      ...(formatted?.accounting ? { accounting: formatted.accounting } : {}),
      ...(formatted?.color ? { formatColor: formatted.color } : {}),
      style: styleIndex,
      ...(formula ? { formula: true } : {}),
      ...(runs && runs.length > 1 ? { runs } : {}),
    }
    return { cell, wrapped: style.wrap }
  }
  const reader = new BinaryReader(data)
  reader.seek(base)

  switch (id) {
    case CELL_BLANK:
    case SHORT_BLANK:
      return null
    case CELL_RK:
    case SHORT_RK: {
      const value = rkNumber(reader.i32())
      return assemble('number', value, String(value))
    }
    case CELL_ERROR:
    case SHORT_ERROR: {
      const code = reader.u8()
      const text = errorText(code)
      return assemble('error', text, text)
    }
    case CELL_BOOL:
    case SHORT_BOOL: {
      const value = reader.u8() !== 0
      return assemble('boolean', value, value ? 'TRUE' : 'FALSE')
    }
    case CELL_REAL:
    case SHORT_REAL: {
      const value = reader.f64()
      return assemble('number', value, String(value))
    }
    case CELL_ST:
    case SHORT_ST: {
      const text = reader.wideString()
      return assemble('text', text, text)
    }
    case CELL_ISST:
    case SHORT_ISST: {
      const index = reader.u32()
      const sharedText = shared[index]
      if (sharedText === undefined) notAWorkbook('a cell points at a string the workbook does not hold')
      return assemble('text', sharedText.text, sharedText.text, false, sharedText.runs ?? undefined)
    }
    case CELL_RSTRING: {
      const rich = richText(reader.richString(), styles.fonts)
      return assemble('text', rich.text, rich.text, false, rich.runs ?? undefined)
    }
    case FMLA_STRING: {
      const text = reader.wideString()
      return assemble('text', text, text, true)
    }
    case FMLA_NUM: {
      const value = reader.f64()
      return assemble('number', value, String(value), true)
    }
    case FMLA_BOOL: {
      const value = reader.u8() !== 0
      return assemble('boolean', value, value ? 'TRUE' : 'FALSE', true)
    }
    case FMLA_ERROR: {
      const code = reader.u8()
      const text = errorText(code)
      return assemble('error', text, text, true)
    }
    default:
      return null
  }
}

function rkNumber(rk: number): number {
  const integer = (rk & 0x02) !== 0
  const scale = (rk & 0x01) !== 0
  let value: number
  if (integer) {
    value = rk >> 2
  } else {
    const buffer = new ArrayBuffer(8)
    const view = new DataView(buffer)
    view.setUint32(0, (rk & 0xfffffffc) >>> 0, false)
    value = view.getFloat64(0, false)
  }
  return scale ? value / 100 : value
}

function errorText(code: number): string {
  switch (code) {
    case 0x00:
      return '#NULL!'
    case 0x07:
      return '#DIV/0!'
    case 0x0f:
      return '#VALUE!'
    case 0x17:
      return '#REF!'
    case 0x1d:
      return '#NAME?'
    case 0x24:
      return '#NUM!'
    case 0x2a:
      return '#N/A'
    default:
      return '#VALUE!'
  }
}

function maxKey(map: Map<number, unknown>): number {
  let highest = 0
  for (const key of map.keys()) if (key > highest) highest = key
  return highest
}

function fillWidths(sized: Map<number, number>, count: number, fallback: number): number[] {
  const out = new Array<number>(count + 1).fill(fallback)
  for (const [index, value] of sized) if (index <= count) out[index] = value
  return out
}

function growRow(
  rowHeights: Map<number, number>,
  row: number,
  text: string,
  columnPx: number,
  style: ResolvedStyle,
  measureText: (text: string, sizePx: number, bold: boolean, family?: string | null) => number,
): void {
  const border = (style.border.left?.width ?? 0) + (style.border.right?.width ?? 1)
  const available = Math.max(20, columnPx - 8 - border)
  const sizePx = style.size * (4 / 3)
  const width = (line: string) => measureText(line, sizePx, style.bold, style.family)
  const lines = Math.min(
    100,
    text
      .split('\n')
      .reduce((total, paragraph) => total + wrappedLines(paragraph, available, width), 0),
  )
  const needed = lines * lineHeightFor(style.size) + 4
  if (needed > (rowHeights.get(row) ?? 0)) rowHeights.set(row, needed)
}

function wrappedLines(text: string, available: number, width: (line: string) => number): number {
  if (width(text) <= available) return 1
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return 1
  let lines = 1
  let extra = 0
  let current = 0
  const space = width(' ')
  for (const word of words) {
    const size = width(word)
    if (current > 0 && current + space + size <= available) {
      current += space + size
      continue
    }
    if (size <= available) {
      if (current > 0) lines += 1
      current = size
      continue
    }
    if (current > 0) lines += 1
    if (word.includes('-')) extra += 1
    let rest = word
    let piece = ''
    while (rest.length > 0) {
      let low = 1
      let high = rest.length
      let fit = 1
      while (low <= high) {
        const middle = (low + high) >> 1
        if (width(rest.slice(0, middle)) <= available) {
          fit = middle
          low = middle + 1
        } else {
          high = middle - 1
        }
      }
      piece = rest.slice(0, fit)
      rest = rest.slice(fit)
      if (rest.length > 0) lines += 1
    }
    current = width(piece)
  }
  return lines + extra
}

let textContext: CanvasRenderingContext2D | null | undefined
let textFamily = 'sans-serif'

function defaultMeasure(
  text: string,
  sizePx: number,
  bold: boolean,
  family?: string | null,
): number {
  if (textContext === undefined) {
    textContext = null
    if (typeof document !== 'undefined') {
      try {
        textContext = document.createElement('canvas').getContext('2d')
        textFamily = getComputedStyle(document.body).fontFamily || textFamily
      } catch {
        textContext = null
      }
    }
  }
  if (textContext) {
    textContext.font = `${bold ? '600' : '400'} ${sizePx}px ${fontStack(family) ?? textFamily}`
    return textContext.measureText(text).width
  }
  return text.length * 7
}

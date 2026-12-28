import { createYielder, throwIfAborted } from '../cooperative'
import type { PatternBitmap, ResolvedStyle } from '../model/style'
import {
  cellKey,
  clampRange,
  type Cell,
  type CellComment,
  type MergeRange,
  type ShapePathCommand,
  type Sheet,
  type SheetImage,
  type SheetShape,
  type TextRun,
  type Workbook,
} from '../model/types'
import { builtinFormat, formatCell, formatValue } from '../number/format'
import { readCompoundFile } from '../cfb/read'
import { WorkbookError, notAWorkbook, overLimit, LIMITS } from '../limits'
import {
  DEFAULT_THEME,
  defaultPalette,
  readThemeColors,
  resolveColor,
  tintColor,
  type ThemeScheme,
} from '../xlsx/theme'
import { parseXmlDocument } from '../xlsx/xml'
import { readZip } from '../zip/zip'
import { columnWidthPixels } from '../model/metrics'
import { resolveBinaryPatternFill, resolvePatternFill } from '../model/pattern'
import { resolveReferences, resolveScales } from '../xlsx/conditional'
import { readXlsChart, resolveXlsCharts, type XlsExternSheet, type XlsPendingChart } from './charts'
import { XlsConditional } from './conditional'

/**
 * The legacy format: a compound file holding a stream of BIFF8 records.
 * Everything the modern reader gets from XML comes from a record here.
 */

const BOF = 0x0809
const EOF = 0x000a
const FILEPASS = 0x002f
const BOUNDSHEET = 0x0085
const PROTECT = 0x0012
const SHEET_EXT = 0x0862
const THEME = 0x0896
const NAME = 0x0018
const SST = 0x00fc
const CONTINUE = 0x003c
const LABELSST = 0x00fd
const LABEL = 0x0204
const NUMBER = 0x0203
const RK = 0x027e
const MULRK = 0x00bd
const FORMULA = 0x0006
const FORMULA_ALT = 0x0206
const FORMULA_OLD = 0x0406
const STRING = 0x0207
const BOOLERR = 0x0205
const FORMAT = 0x041e
const XF = 0x00e0
const FONT = 0x0031
const PALETTE = 0x0092
const COLINFO = 0x007d
const BLANK = 0x0201
const MULBLANK = 0x00be
const ROW = 0x0208
const DEFAULTROWHEIGHT = 0x0225
const MERGEDCELLS = 0x00e5
const WINDOW2 = 0x023e
const PANE = 0x0041
const DATEMODE = 0x0022
const AUTOFILTERINFO = 0x009d
const WINDOW1 = 0x003d
const MSODRAWINGGROUP = 0x00eb
const MSODRAWING = 0x00ec
const OBJ = 0x005d
const TXO = 0x01b6
const NOTE = 0x001c
const EXTERNSHEET = 0x0017

const BIFF8 = 0x0600

const DEFAULT_COLUMN = 96
const DEFAULT_ROW = 24
const DEFAULT_ROWS = 100
const DEFAULT_COLUMNS = 26

type BiffRecord = { id: number; data: Uint8Array }

type SharedString = { text: string; runs: TextRun[] | null }
type SstFormatRun = { ich: number; ifnt: number }

type Book = {
  sheets: { name: string; offset: number; hidden: boolean; index: number }[]
  filterDatabases: Map<number, MergeRange>
  activeTab?: number
  strings: SharedString[]
  date1904: boolean
  fonts: Font[]
  formats: Map<number, string>
  xfs: Xf[]
  palette: string[]
  theme: ThemeScheme
  blips: XlsBlip[]
  externSheets: XlsExternSheet[]
}

type Font = {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  size: number
  family: string | null
  colorIndex: number
}

type Xf = {
  font: number
  format: number
  align: ResolvedStyle['align']
  valign: ResolvedStyle['valign']
  rotation: number
  wrap: boolean
  fillPattern: number
  patternColour: number
  patternBackground: number
  lines: number
  borderColours: number
}

type XlsBlip = { src: string | null; pattern?: PatternBitmap }

type XlsImageAnchor = {
  fromColumn: number
  fromRow: number
  fromColumnOffset: number
  fromRowOffset: number
  toColumn: number
  toRow: number
  toColumnOffset: number
  toRowOffset: number
  src: string | null
  order: number
}

type EscherRecord = {
  type: number
  instance: number
  data: Uint8Array
  children: EscherRecord[]
}

/** The turn the file states, counted the way the modern format counts it. */
function angle(value: number): number {
  if (value > 0 && value <= 90) return value
  if (value > 90 && value <= 180) return -(value - 90)
  return 0
}

export async function readXls(bytes: Uint8Array, signal?: AbortSignal): Promise<Workbook> {
  throwIfAborted(signal)
  const file = readCompoundFile(bytes)
  throwIfAborted(signal)

  const names = file.names().map((name) => name.toLowerCase())
  if (names.includes('encryptedpackage') || names.includes('encryptioninfo')) {
    throw new WorkbookError(
      'This workbook is encrypted. A password-protected workbook cannot be read, and this one is not damaged.',
    )
  }

  const stream = file.read('Workbook') ?? file.read('Book')
  if (!stream) notAWorkbook('it holds no workbook stream')

  const streamRecords = walk(stream, 0, signal)
  const firstRecord = await streamRecords.next()
  const first = firstRecord.done ? undefined : firstRecord.value
  throwIfAborted(signal)
  if (!first || first.id !== BOF) notAWorkbook('it does not start with a workbook header')

  const version = u16(first.data, 0)
  if (version !== BIFF8) {
    throw new WorkbookError(
      version === 0x0500
        ? 'This workbook was saved by Excel 95 or older, which this product does not read. Open it in Excel and save it as Excel 97 or later.'
        : `This workbook is in a format this product does not read (version ${version.toString(16)}).`,
    )
  }

  const book = await readGlobals(first, streamRecords, signal)
  throwIfAborted(signal)

  const sheets: Sheet[] = []
  const pendingCharts: XlsPendingChart[][] = []
  const check = createYielder(signal)
  for (const entry of book.sheets) {
    const pause = check()
    if (pause) await pause
    if (sheets.length >= LIMITS.sheets) overLimit('sheet', LIMITS.sheets)
    const read = await readSheet(stream, entry, book, signal)
    sheets.push(read.sheet)
    pendingCharts.push(read.charts)
  }

  if (sheets.length === 0) notAWorkbook('it holds no sheets')
  throwIfAborted(signal)
  resolveReferences(sheets)
  for (let index = 0; index < sheets.length; index += 1) {
    const charts = resolveXlsCharts(pendingCharts[index] ?? [], sheets)
    if (charts.length > 0) sheets[index]!.charts = charts
  }

  const activeSheet =
    book.activeTab === undefined
      ? -1
      : book.sheets.findIndex((entry) => entry.index === (book.activeTab ?? 0) + 1)

  return {
    sheets,
    styles: book.xfs.map((xf) => resolveStyle(xf, book.fonts, book.palette)),
    date1904: book.date1904,
    ...(activeSheet >= 0 ? { activeSheet } : {}),
  }
}

function resolveStyle(xf: Xf, fonts: Font[], palette: string[]): ResolvedStyle {
  const font = fonts[xf.font] ?? fonts[0]
  const fill = resolveBinaryPatternFill(
    xf.fillPattern,
    fillColour(xf.patternColour, palette),
    fillColour(xf.patternBackground, palette),
  )

  return {
    bold: font?.bold ?? false,
    italic: font?.italic ?? false,
    underline: font?.underline ?? false,
    strike: font?.strike ?? false,
    size: font?.size ?? 11,
    family: font?.family ?? null,
    color: colour(font?.colorIndex ?? 0, palette),
    fill: fill?.fill ?? null,
    ...(fill?.fillPattern ? { fillPattern: fill.fillPattern } : {}),
    align: xf.align,
    valign: xf.valign,
    rotation: xf.rotation,
    wrap: xf.wrap,
    numFmt: '',
    border: sides(xf.lines, xf.borderColours, palette),
  }
}

async function readGlobals(
  first: BiffRecord,
  streamRecords: AsyncGenerator<BiffRecord>,
  signal?: AbortSignal,
): Promise<Book> {
  const book: Book = {
    sheets: [],
    filterDatabases: new Map(),
    strings: [],
    date1904: false,
    fonts: [],
    formats: new Map(),
    xfs: [],
    palette: defaultPalette(),
    theme: DEFAULT_THEME,
    blips: [],
    externSheets: [],
  }

  const sstSegments: Uint8Array[] = []
  const drawingGroupSegments: Uint8Array[] = []
  const themeSegments: Uint8Array[] = []
  let collecting = false
  let collectingDrawingGroup = false
  let collectingTheme = false
  let sheetIndex = 0
  const check = createYielder(signal)
  const records = (async function* () {
    yield first
    for await (const record of streamRecords) yield record
  })()

  for await (const record of records) {
    const pause = check()
    if (pause) await pause
    if (record.id === FILEPASS) {
      throw new WorkbookError(
        'This workbook is encrypted. A password-protected workbook cannot be read, and this one is not damaged.',
      )
    }
    if (record.id === EOF) break

    if (record.id === SST) {
      sstSegments.length = 0
      sstSegments.push(record.data)
      collecting = true
      continue
    }
    if (record.id === CONTINUE && collecting) {
      sstSegments.push(record.data)
      continue
    }
    collecting = false
    if (record.id === MSODRAWINGGROUP) {
      drawingGroupSegments.push(record.data)
      collectingDrawingGroup = true
      continue
    }
    if (record.id === CONTINUE && collectingDrawingGroup) {
      drawingGroupSegments.push(record.data)
      continue
    }
    collectingDrawingGroup = false
    if (record.id === THEME) {
      themeSegments.length = 0
      themeSegments.push(record.data)
      collectingTheme = true
      continue
    }
    if (record.id === CONTINUE && collectingTheme) {
      themeSegments.push(record.data)
      continue
    }
    collectingTheme = false

    switch (record.id) {
      case BOUNDSHEET: {
        sheetIndex += 1
        const offset = u32(record.data, 0)
        const visibility = record.data[4]
        const name = byteString(record.data, 6)
        if (record.data[5] === 0 && name) {
          book.sheets.push({ name, offset, hidden: visibility === 1 || visibility === 2, index: sheetIndex })
        }
        break
      }
      case NAME: {
        const filter = filterDatabase(record.data)
        if (filter) book.filterDatabases.set(filter.sheetIndex, filter.range)
        break
      }
      case EXTERNSHEET: {
        const count = record.data.length >= 2 ? u16(record.data, 0) : 0
        for (let index = 0; index < count; index += 1) {
          const at = 2 + index * 6
          if (at + 6 > record.data.length) break
          book.externSheets.push({ first: u16(record.data, at + 2), last: u16(record.data, at + 4) })
        }
        break
      }
      case WINDOW1:
        if (record.data.length >= 12) book.activeTab = u16(record.data, 10)
        break
      case DATEMODE:
        book.date1904 = u16(record.data, 0) === 1
        break
      case FORMAT:
        book.formats.set(u16(record.data, 0), shortString(record.data, 2))
        break
      case FONT: {
        // BIFF8 reserves font index 4; records after the fourth take index 5.
        if (book.fonts.length === 4) {
          const first = book.fonts[0]
          book.fonts.push(
            first
              ? { ...first }
              : { bold: false, italic: false, underline: false, strike: false, size: 10, family: null, colorIndex: 0 },
          )
        }
        book.fonts.push({
          size: u16(record.data, 0) / 20,
          bold: u16(record.data, 6) >= 700,
          italic: (u16(record.data, 2) & 0x02) !== 0,
          strike: (u16(record.data, 2) & 0x08) !== 0,
          underline: record.data[10] !== 0,
          family: byteString(record.data, 14) || null,
          colorIndex: u16(record.data, 4),
        })
        break
      }
      case PALETTE: {
        const count = u16(record.data, 0)
        for (let index = 0; index < count; index += 1) {
          const at = 2 + index * 4
          // The file overrides entries 8 to 63 of the standard palette.
          book.palette[8 + index] = `rgb(${record.data[at]}, ${record.data[at + 1]}, ${record.data[at + 2]})`
        }
        break
      }
      case XF: {
        const alignment = u16(record.data, 6)
        book.xfs.push({
          font: u16(record.data, 0),
          format: u16(record.data, 2),
          align: horizontal(alignment & 0x07),
          valign: vertical((alignment >> 4) & 0x07),
          wrap: (alignment & 0x08) !== 0,
          rotation: angle(record.data[7] ?? 0),
          fillPattern: (u32(record.data, 14) >>> 26) & 0x3f,
          patternColour: u16(record.data, 18) & 0x7f,
          patternBackground: (u16(record.data, 18) >>> 7) & 0x7f,
          lines: u32(record.data, 10),
          borderColours: u32(record.data, 14),
        })
        break
      }
      default:
        break
    }
  }

  if (drawingGroupSegments.length > 0) book.blips = readDrawingBlips(drawingGroupSegments)
  if (themeSegments.length > 0) book.theme = await readLegacyTheme(concatBytes(themeSegments))
  if (sstSegments.length > 0) {
    book.strings = await readSst(sstSegments, book.fonts, book.palette, signal)
  }

  return book
}

async function readLegacyTheme(data: Uint8Array): Promise<ThemeScheme> {
  if (data.length < 16) return DEFAULT_THEME
  const version = u32(data, 12)
  if (version === 124226 || version !== 0) return DEFAULT_THEME
  try {
    const zip = readZip(data.subarray(16))
    const name = 'theme/theme/theme1.xml'
    if (!zip.entries.has(name)) return DEFAULT_THEME
    const xml = new TextDecoder().decode(await zip.read(name))
    const document = parseXmlDocument(xml, () => {
      throw new Error('a legacy theme package is not valid XML')
    })
    return readThemeColors(document) ?? DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

/** A legacy SheetExt record's optional colour, falling back to its palette index. */
function sheetExtTabColor(
  data: Uint8Array,
  palette: string[],
  theme: ThemeScheme,
): string | null {
  if (data.length < 20) return null
  const plain = u32(data, 16) & 0x7f
  const legacy = plain >= 0x08 && plain <= 0x3f ? (palette[plain] ?? null) : null
  if (data.length < 40 || u32(data, 12) !== 0x28) return legacy
  const plain12 = u32(data, 20) & 0x7f
  if (plain12 !== plain) return legacy
  return sheetExtOptionalColor(data, palette, theme) ?? legacy
}

function sheetExtOptionalColor(
  data: Uint8Array,
  palette: string[],
  theme: ThemeScheme,
): string | null {
  const type = u32(data, 24)
  const value = u32(data, 28)
  let base: string | null = null
  if (type === 1) {
    if (value !== 0x40 && value !== 0x41 && value < palette.length) {
      base = palette[value] ?? null
    }
  } else if (type === 2) {
    const red = data[28] ?? 0
    const green = data[29] ?? 0
    const blue = data[30] ?? 0
    const alpha = data[31] ?? 255
    base =
      alpha === 255
        ? `rgb(${red}, ${green}, ${blue})`
        : `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`
  } else if (type === 3) {
    const entry = value < theme.length ? theme[value] : undefined
    if (entry) {
      base = entry.startsWith('rgb') ? entry : resolveColor({ rgb: entry }, theme)
    }
  } else {
    return null
  }
  if (!base) return null
  const tint = f64(data, 32)
  if (!Number.isFinite(tint) || tint === 0) return base
  return tintColor(base, Math.max(-1, Math.min(1, tint)))
}

async function readSheet(
  stream: Uint8Array,
  entry: { name: string; offset: number; hidden: boolean; index: number },
  book: Book,
  signal?: AbortSignal,
): Promise<{ sheet: Sheet; charts: XlsPendingChart[] }> {
  const cells = new Map<string, Cell>()
  const painted = new Map<string, number>()
  const columnWidths = new Map<number, number>()
  const rowHeights = new Map<number, number>()
  const merges: MergeRange[] = []
  const hiddenRows: number[] = []
  const hiddenColumns: number[] = []
  const rowDefaults = new Map<number, { first: number; last: number; style: number }>()
  let frozen = { rows: 0, columns: 0 }
  let frozenCandidate = false
  let gridlines = true
  let zoom = 1
  let protectedSheet = false
  let tabColor: string | null = null
  let filterColumns = 0
  let defaultRowHeight = DEFAULT_ROW
  let rowCount = 0
  let columnCount = 0
  let count = 0
  let pending: { row: number; column: number; style: number } | null = null
  const commentTexts = new Map<number, string>()
  const notes: { row: number; column: number; objectId: number; author: string }[] = []
  let lastObjectId: number | null = null
  let txo: { objectId: number; remaining: number; text: string } | null = null
  let textContinuation = false
  let drawingStarted = false
  const drawingParts: Uint8Array[] = []
  const pictureAnchors: XlsImageAnchor[] = []
  const pendingChartStreams: { objectId: number; records: BiffRecord[] }[] = []
  let chartRecords: BiffRecord[] | null = null
  let chartObjectId: number | null = null
  let lastObject: { type: number; objectId: number } | null = null
  const conditionalReader = new XlsConditional(book.palette)
  const check = createYielder(signal)

  const records = walk(stream, entry.offset, signal)
  let depth = 0

  for await (const record of records) {
    const pause = check()
    if (pause) await pause
    if (chartRecords) {
      chartRecords.push(record)
      if (record.id === EOF) {
        depth -= 1
        if (chartObjectId !== null) pendingChartStreams.push({ objectId: chartObjectId, records: chartRecords })
        chartRecords = null
        chartObjectId = null
      }
      continue
    }
    if (record.id === BOF) {
      depth += 1
      if (depth === 2 && record.data.length >= 4 && u16(record.data, 2) === 0x0020) {
        chartRecords = [record]
        chartObjectId = lastObject?.type === 5 ? lastObject.objectId : null
      }
      continue
    }
    if (record.id === EOF) {
      if (depth <= 1) break
      depth -= 1
      continue
    }
    if (depth !== 1) continue

    if (textContinuation) {
      if (record.id === CONTINUE) {
        if (txo) {
          const chunk = record.data
          if (chunk.length > 0) {
            const wide = (chunk[0]! & 0x01) !== 0
            let at = 1
            const available = wide ? Math.floor((chunk.length - 1) / 2) : chunk.length - 1
            const take = Math.min(txo.remaining, available)
            for (let count = 0; count < take; count += 1) {
              if (wide) {
                txo.text += String.fromCharCode(u16(chunk, at))
                at += 2
              } else {
                txo.text += String.fromCharCode(chunk[at] ?? 0)
                at += 1
              }
            }
            txo.remaining -= take
            if (txo.remaining === 0) {
              commentTexts.set(txo.objectId, txo.text)
              txo = null
            }
          }
        }
        continue
      }
      textContinuation = false
      txo = null
    }

    if (record.id === MSODRAWING) {
      drawingParts.push(record.data)
      drawingStarted = true
      continue
    }
    if (record.id === CONTINUE) {
      if (drawingStarted) drawingParts.push(record.data)
      continue
    }
    conditionalReader.handle(record.id, record.data)

    switch (record.id) {
      case LABELSST: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        const style = u16(record.data, 4)
        const shared = book.strings[u32(record.data, 6)]
        const text = shared?.text ?? ''
        put(row, column, style, 'text', text, text, false, shared?.runs ?? undefined)
        break
      }
      case LABEL: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        const style = u16(record.data, 4)
        const text = shortString(record.data, 6)
        put(row, column, style, 'text', text, text)
        break
      }
      case NUMBER: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        put(row, column, u16(record.data, 4), 'number', f64(record.data, 6), null)
        break
      }
      case RK: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        put(row, column, u16(record.data, 4), 'number', rkNumber(u32(record.data, 6)), null)
        break
      }
      case MULRK: {
        const row = u16(record.data, 0)
        const first = u16(record.data, 2)
        const cellsAt = Math.max(0, Math.floor((record.data.length - 6) / 6))
        for (let index = 0; index < cellsAt; index += 1) {
          const at = 4 + index * 6
          put(row, first + index, u16(record.data, at), 'number', rkNumber(u32(record.data, at + 2)), null)
        }
        break
      }
      case BLANK: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        paint(row, column, u16(record.data, 4))
        break
      }
      case MULBLANK: {
        const row = u16(record.data, 0)
        const first = u16(record.data, 2)
        const last = u16(record.data, record.data.length - 2)
        for (let column = first; column <= last; column += 1) {
          paint(row, column, u16(record.data, 4 + (column - first) * 2))
        }
        break
      }
      case BOOLERR: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        const style = u16(record.data, 4)
        const isError = record.data[7] === 1
        const value = record.data[6]
        if (isError) put(row, column, style, 'error', errorText(value), errorText(value))
        else put(row, column, style, 'boolean', value === 1, value === 1 ? 'TRUE' : 'FALSE')
        break
      }
      case FORMULA:
      case FORMULA_ALT:
      case FORMULA_OLD: {
        const row = u16(record.data, 0)
        const column = u16(record.data, 2)
        const style = u16(record.data, 4)
        if (record.data[12] === 0xff && record.data[13] === 0xff) {
          const kind = record.data[6]
          if (kind === 0) {
            pending = { row, column, style }
          } else if (kind === 1) {
            const value = record.data[8] === 1
            put(row, column, style, 'boolean', value, value ? 'TRUE' : 'FALSE', true)
          } else if (kind === 2) {
            const code = record.data[8]
            put(row, column, style, 'error', errorText(code), errorText(code), true)
          } else if (kind === 3) {
            put(row, column, style, 'text', '', '', true)
          }
        } else {
          put(row, column, style, 'number', f64(record.data, 6), null, true)
        }
        break
      }
      case STRING: {
        if (pending) {
          const text = shortString(record.data, 0)
          put(pending.row, pending.column, pending.style, 'text', text, text, true)
          pending = null
        }
        break
      }
      case COLINFO: {
        const first = u16(record.data, 0)
        const last = Math.min(u16(record.data, 2), 255)
        const width = u16(record.data, 4) / 256
        const hidden = (u16(record.data, 8) & 0x01) !== 0
        const pixels = columnWidthPixels(width, book.fonts[0])
        for (let column = first; column <= last; column += 1) {
          if (hidden) hiddenColumns.push(column + 1)
          else columnWidths.set(column + 1, pixels)
        }
        break
      }
      case ROW: {
        const row = u16(record.data, 0) + 1
        const first = u16(record.data, 2)
        const last = u16(record.data, 4)
        const flags = u32(record.data, 12)
        if ((flags & 0x20) !== 0) hiddenRows.push(row)
        const height = u16(record.data, 6) & 0x7fff
        // The height is in twips, twenty to a point: 255 means the default.
        if (height > 0 && height !== 255) rowHeights.set(row, Math.round((height / 20) * (4 / 3)))
        if ((flags & 0x80) !== 0) {
          const style = (flags >>> 16) & 0x0fff
          if (book.xfs[style]) rowDefaults.set(row, { first, last, style })
        }
        break
      }
      case DEFAULTROWHEIGHT: {
        if (record.data.length >= 4) {
          const height = u16(record.data, 2) & 0x7fff
          if (height > 0) defaultRowHeight = Math.round((height / 20) * (4 / 3))
        }
        break
      }
      case MERGEDCELLS: {
        const ranges = u16(record.data, 0)
        for (let index = 0; index < ranges; index += 1) {
          const at = 2 + index * 8
          const merge = {
            r1: u16(record.data, at) + 1,
            r2: u16(record.data, at + 2) + 1,
            c1: u16(record.data, at + 4) + 1,
            c2: u16(record.data, at + 6) + 1,
          }
          if (merge.r1 <= merge.r2 && merge.c1 <= merge.c2) {
            if ((merge.r2 - merge.r1 + 1) * (merge.c2 - merge.c1 + 1) > LIMITS.cellsPerSheet) {
              overLimit('cell', LIMITS.cellsPerSheet)
            }
          }
          if (merge.r1 !== merge.r2 || merge.c1 !== merge.c2) merges.push(merge)
        }
        break
      }
      case WINDOW2: {
        if (record.data.length >= 2) {
          const flags = u16(record.data, 0)
          frozenCandidate = (flags & 0x08) !== 0
          gridlines = (flags & 0x02) !== 0
        }
        if (record.data.length >= 14) {
          const scale = u16(record.data, 12)
          if (scale >= 10 && scale <= 400) {
            zoom = Math.min(4, Math.max(0.1, scale / 100))
          }
        }
        break
      }
      case PANE:
        if (frozenCandidate) {
          frozen = {
            columns: u16(record.data, 0),
            rows: u16(record.data, 2),
          }
        }
        break
      case PROTECT:
        protectedSheet = true
        break
      case SHEET_EXT:
        tabColor = sheetExtTabColor(record.data, book.palette, book.theme)
        break
      case AUTOFILTERINFO:
        filterColumns = u16(record.data, 0)
        break
      case OBJ: {
        const object = objectInfo(record.data)
        lastObject = object
        lastObjectId = object?.objectId ?? null
        break
      }
      case TXO: {
        if (record.data.length >= 16 && lastObjectId !== null) {
          const remaining = u16(record.data, 10)
          if (remaining === 0) commentTexts.set(lastObjectId, '')
          else txo = { objectId: lastObjectId, remaining, text: '' }
        }
        lastObjectId = null
        textContinuation = true
        break
      }
      case NOTE: {
        const parsed = readNote(record.data)
        if (parsed) notes.push(parsed)
        break
      }
      default:
        break
    }
  }

  rowCount = Math.max(rowCount, ...rowHeights.keys(), DEFAULT_ROWS)
  columnCount = Math.max(columnCount, DEFAULT_COLUMNS)

  rowCount = Math.min(rowCount, LIMITS.rows)
  columnCount = Math.min(columnCount, LIMITS.columns)

  const columnPixels = fill(columnWidths, columnCount, DEFAULT_COLUMN)
  const rowPixels = fill(rowHeights, rowCount, defaultRowHeight)
  const chartObjectIds = new Set(pendingChartStreams.map((chart) => chart.objectId))
  let sheetsShapes: {
    shapes: SheetShape[]
    skipped: number
    chartBoxes: Map<number, XlsChartBox>
  } = { shapes: [], skipped: 0, chartBoxes: new Map() }
  if (drawingParts.length > 0) {
    const drawing = concatBytes(drawingParts)
    pictureAnchors.push(...readPictureAnchors(drawing, book.blips))
    const noteObjectIds = new Set(notes.map((note) => note.objectId))
    sheetsShapes = readXlsShapes(
      drawing,
      columnPixels,
      rowPixels,
      DEFAULT_COLUMN,
      defaultRowHeight,
      book.palette,
      book.blips,
      noteObjectIds,
      commentTexts,
      chartObjectIds,
    )
  }
  const pendingCharts: XlsPendingChart[] = []
  for (const stream of pendingChartStreams) {
    const source = readXlsChart(stream.records, book.externSheets, entry.index - 1)
    if (!source) continue
    const box = sheetsShapes.chartBoxes.get(stream.objectId)
    if (!box) continue
    pendingCharts.push({
      order: box.order,
      fromRow: box.row,
      fromColumn: box.column,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      source,
    })
  }

  // A row's default XF paints cells in its span that carry no cell record of
  // their own, so an empty grey band across a row draws its fill.
  for (const [row, span] of rowDefaults) {
    const pause = check()
    if (pause) await pause
    const first = Math.max(0, span.first)
    const last = Math.min(span.last, LIMITS.columns, columnCount)
    for (let column = first; column < last; column += 1) {
      const key = cellKey(row, column + 1)
      if (cells.has(key) || painted.has(key)) continue
      count += 1
      if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)
      painted.set(key, span.style)
    }
  }

  if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)

  const filterDatabaseRange = book.filterDatabases.get(entry.index)
  const clampedFilter =
    filterColumns > 0 && filterDatabaseRange
      ? clampRange(filterDatabaseRange, rowCount, columnCount)
      : null
  const autoFilters = clampedFilter ? [clampedFilter] : undefined
  const comments = new Map<string, CellComment>()
  for (const note of notes) {
    let text = commentTexts.get(note.objectId)?.trim() ?? ''
    if (text === '') continue
    if (note.author && text.startsWith(`${note.author}:`)) {
      const rest = text.slice(note.author.length + 1)
      if (/^[\r\n]/.test(rest)) text = rest.replace(/^[\r\n]+/, '').trim()
    }
    if (text === '') continue
    comments.set(cellKey(note.row + 1, note.column + 1), {
      text,
      author: note.author || null,
    })
  }

  if (pictureAnchors.length > LIMITS.pictures) overLimit('picture', LIMITS.pictures)
  const images = placeXlsImages(pictureAnchors, columnPixels, rowPixels, DEFAULT_COLUMN, defaultRowHeight)
  const conditional = resolveScales(
    conditionalReader.rules(rowCount, columnCount),
    cells,
    book.date1904,
  )

  const sheet: Sheet = {
    name: entry.name,
    part: '',
    hidden: entry.hidden,
    rowCount,
    columnCount,
    columnWidths: columnPixels,
    rowHeights: rowPixels,
    cells,
    merges,
    frozen: {
      rows: Math.min(frozen.rows, Math.max(0, rowCount - 1)),
      columns: Math.min(frozen.columns, Math.max(0, columnCount - 1)),
    },
    hiddenRows,
    hiddenColumns,
    images,
    conditional,
    charts: [],
    shapes: sheetsShapes.shapes,
    skippedShapes: sheetsShapes.skipped,
    painted,
    tables: [],
    tabColor,
    protected: protectedSheet,
    gridlines,
    zoom,
    ...(autoFilters ? { autoFilters } : {}),
    ...(comments.size > 0 ? { comments } : {}),
  }
  return { sheet, charts: pendingCharts }

  function put(
    row: number,
    column: number,
    style: number,
    type: Cell['type'],
    value: Cell['value'],
    raw: string | null,
    fromFormula = false,
    runs?: TextRun[],
  ): void {
    const index = row + 1
    const key = column + 1
    if (index > rowCount) rowCount = index
    if (key > columnCount) columnCount = key
    count += 1
    if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)

    const xf = book.xfs[style]
    const code = xf ? (book.formats.get(xf.format) ?? builtinFormat(xf.format)) : ''
    const formatted = raw === null || raw === undefined ? formatCell(value, code, { date1904: book.date1904 }) : null
    const display =
      raw ?? formatted?.display ?? formatValue(value, code, { date1904: book.date1904 }) ?? String(value)

    const styleIndex = xf ? Math.min(style, book.xfs.length - 1) : 0
    cells.set(cellKey(index, key), {
      type,
      value,
      display,
      ...(formatted?.color ? { formatColor: formatted.color } : {}),
      style: Math.max(0, styleIndex),
      formula: fromFormula,
      ...(runs && runs.length > 1 ? { runs } : {}),
    })
  }

  /** A cell the file paints and leaves empty: a fill and a border, and no value. */
  function paint(row: number, column: number, style: number): void {
    const index = row + 1
    const key = column + 1
    if (index > rowCount) rowCount = index
    if (key > columnCount) columnCount = key
    count += 1
    if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)

    const styleIndex = book.xfs[style] ? Math.min(style, book.xfs.length - 1) : 0
    painted.set(cellKey(index, key), Math.max(0, styleIndex))
  }
}

/* ------------------------------------------------------------- the drawings */

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff]

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

function parseEscher(data: Uint8Array, depth = 0): EscherRecord[] {
  const records: EscherRecord[] = []
  let at = 0
  while (at + 8 <= data.length && depth < 16) {
    const vi = u16(data, at)
    const type = u16(data, at + 2)
    const length = u32(data, at + 4)
    const bodyAt = at + 8
    if (bodyAt > data.length) break
    const end = bodyAt + length
    const ver = vi & 0x0f
    // An old BIFF drawing record may hold a container whose declared length
    // includes child records Excel split into following MSODRAWING records.
    // Parse the children the slice does hold; non-container overruns are not safe.
    if (end > data.length && ver !== 0x0f) break
    const body = data.subarray(bodyAt, Math.min(end, data.length))
    records.push({
      type,
      instance: vi >>> 4,
      data: body,
      children: ver === 0x0f ? parseEscher(body, depth + 1) : [],
    })
    at = end > data.length ? data.length : end
  }
  return records
}

function eachEscher(records: EscherRecord[], visit: (record: EscherRecord) => void): void {
  for (const record of records) {
    visit(record)
    if (record.children.length > 0) eachEscher(record.children, visit)
  }
}

function findBytes(data: Uint8Array, needle: number[]): number {
  outer: for (let at = 0; at + needle.length <= data.length; at += 1) {
    for (let index = 0; index < needle.length; index += 1) {
      if (data[at + index] !== needle[index]) continue outer
    }
    return at
  }
  return -1
}

function dataUrl(mime: string, bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:${mime};base64,${btoa(binary)}`
}

/** Every OfficeArtBSE in the workbook drawing group, in BStore order (1-based `pib`). */
function readDrawingBlips(parts: Uint8Array[]): XlsBlip[] {
  const blips: XlsBlip[] = []
  let bytes = 0
  const visit = (records: EscherRecord[]) => {
    for (const record of records) {
      if (record.type === 0xf001) {
        for (const child of record.children) {
          if (child.type !== 0xf007) continue
          const blip = readBlip(child.data)
          bytes += blip.bytes
          if (bytes > LIMITS.pictureBytes) overLimit('picture size', LIMITS.pictureBytes)
          blips.push({ src: blip.src, ...(blip.pattern ? { pattern: blip.pattern } : {}) })
        }
      } else if (record.children.length > 0) {
        visit(record.children)
      }
    }
  }
  visit(parseEscher(concatBytes(parts)))
  return blips
}

const BLIP_DIB = 0xf01f
const MAX_PATTERN_TILE = 64

type BlipRead = { src: string | null; bytes: number; pattern?: PatternBitmap }

function readBlip(bse: Uint8Array): BlipRead {
  if (bse.length < 44) return { src: null, bytes: 0 }
  const length = u32(bse, 40)
  const end = Math.min(bse.length, 44 + length)
  const payload = bse.subarray(44, end)
  return readBlipRecord(u16(bse, 38), u16(bse, 36) >>> 4, payload)
}

function readBlipRecord(type: number, instance: number, payload: Uint8Array): BlipRead {
  if (type === BLIP_DIB) {
    const pattern = readPatternDib(payload, instance)
    return pattern
      ? { src: null, bytes: payload.length, pattern }
      : { src: null, bytes: 0 }
  }
  const png = findBytes(payload, PNG_SIGNATURE)
  if (png >= 0) {
    const image = payload.subarray(png)
    return { src: dataUrl('image/png', image), bytes: image.length }
  }
  const jpeg = findBytes(payload, JPEG_SIGNATURE)
  if (jpeg >= 0) {
    const image = payload.subarray(jpeg)
    return { src: dataUrl('image/jpeg', image), bytes: image.length }
  }
  return { src: null, bytes: 0 }
}

/** Decode the one-bit DIB tile carried by an OfficeArtBlipDIB record. */
function readPatternDib(payload: Uint8Array, instance: number): PatternBitmap | null {
  const uids = instance === 0x7a9 ? 32 : 16
  const start = uids + 1
  if (payload.length < start + 40) return null
  const dib = payload.subarray(start)
  const headerSize = u32(dib, 0)
  if (headerSize < 40 || headerSize > dib.length) return null
  const width = i32(dib, 4)
  const signedHeight = i32(dib, 8)
  const height = Math.abs(signedHeight)
  const bitCount = u16(dib, 14)
  const compression = u32(dib, 16)
  if (width <= 0 || height <= 0 || width > MAX_PATTERN_TILE || height > MAX_PATTERN_TILE) {
    return null
  }
  if (u16(dib, 12) !== 1 || bitCount !== 1 || compression !== 0) return null

  const clrUsed = u32(dib, 32)
  const paletteEntries = clrUsed === 0 ? 2 : clrUsed
  if (paletteEntries < 2 || paletteEntries > 256) return null
  const rowBytes = (((width + 31) >>> 5) << 2)
  const pixelStart = headerSize + paletteEntries * 4
  if (pixelStart + rowBytes * height > dib.length) return null

  const luminance = (at: number) => {
    const blue = dib[at] ?? 0
    const green = dib[at + 1] ?? 0
    const red = dib[at + 2] ?? 0
    return 0.299 * red + 0.587 * green + 0.114 * blue
  }
  const first = luminance(headerSize)
  const second = luminance(headerSize + 4)
  const foreground = first < second ? 0 : 1

  const rows: string[] = []
  for (let y = 0; y < height; y += 1) {
    const sourceY = signedHeight < 0 ? y : height - 1 - y
    const rowStart = pixelStart + sourceY * rowBytes
    let bits = ''
    for (let x = 0; x < width; x += 1) {
      const byte = dib[rowStart + (x >>> 3)] ?? 0
      const bit = (byte >>> (7 - (x & 7))) & 1
      bits += bit === foreground ? '1' : '0'
    }
    rows.push(bits)
  }
  return { width, height, rows }
}

function findInEscher(records: EscherRecord[], type: number): EscherRecord | undefined {
  for (const record of records) {
    if (record.type === type) return record
    const nested = findInEscher(record.children, type)
    if (nested) return nested
  }
  return undefined
}

/** The picture id from an OfficeArtFOPT property table (property 0x0104). */
function pibOf(options: EscherRecord): number | null {
  for (let index = 0; index < options.instance; index += 1) {
    const at = index * 6
    if (at + 6 > options.data.length) break
    const property = u16(options.data, at) & 0x3fff
    if (property === 0x0104) return u32(options.data, at + 2)
  }
  return null
}

function anchorOf(data: Uint8Array): Omit<XlsImageAnchor, 'src' | 'order'> | null {
  if (data.length < 18) return null
  const fromColumn = u16(data, 2)
  const fromColumnOffset = u16(data, 4) / 1024
  const fromRow = u16(data, 6)
  const fromRowOffset = u16(data, 8) / 256
  const toColumn = u16(data, 10)
  const toColumnOffset = u16(data, 12) / 1024
  const toRow = u16(data, 14)
  const toRowOffset = u16(data, 16) / 256
  if (
    fromColumn > LIMITS.columns ||
    toColumn > LIMITS.columns ||
    fromRow > LIMITS.rows ||
    toRow > LIMITS.rows
  ) {
    return null
  }
  return {
    fromColumn,
    fromRow,
    fromColumnOffset,
    fromRowOffset,
    toColumn,
    toRow,
    toColumnOffset,
    toRowOffset,
  }
}

function readPictureAnchors(drawing: Uint8Array, blips: XlsBlip[]): XlsImageAnchor[] {
  const anchors: XlsImageAnchor[] = []
  let order = 0
  eachEscher(parseEscher(drawing), (record) => {
    if (record.type !== 0xf004) return
    const current = order++
    const options = findInEscher(record.children, 0xf00b)
    const anchor = findInEscher(record.children, 0xf010)
    if (!options || !anchor) return
    const pib = pibOf(options)
    if (pib === null) return
    const position = anchorOf(anchor.data)
    if (!position) return
    anchors.push({
      ...position,
      src: pib > 0 ? (blips[pib - 1]?.src ?? null) : null,
      order: current,
    })
  })
  return anchors
}

function placeXlsImages(
  anchors: XlsImageAnchor[],
  columnWidths: number[],
  rowHeights: number[],
  defaultColumn: number,
  defaultRow: number,
): SheetImage[] {
  const xOf = (column: number) => {
    let x = 0
    for (let index = 1; index < column; index += 1) x += columnWidths[index] ?? defaultColumn
    return x
  }
  const yOf = (row: number) => {
    let y = 0
    for (let index = 1; index < row; index += 1) y += rowHeights[index] ?? defaultRow
    return y
  }

  return anchors.map((anchor) => {
    const x =
      xOf(anchor.fromColumn + 1) +
      anchor.fromColumnOffset * (columnWidths[anchor.fromColumn + 1] ?? defaultColumn)
    const y =
      yOf(anchor.fromRow + 1) +
      anchor.fromRowOffset * (rowHeights[anchor.fromRow + 1] ?? defaultRow)
    const right =
      xOf(anchor.toColumn + 1) +
      anchor.toColumnOffset * (columnWidths[anchor.toColumn + 1] ?? defaultColumn)
    const bottom =
      yOf(anchor.toRow + 1) +
      anchor.toRowOffset * (rowHeights[anchor.toRow + 1] ?? defaultRow)
    return {
      fromRow: anchor.fromRow + 1,
      fromColumn: anchor.fromColumn + 1,
      x,
      y,
      width: Math.max(0, right - x),
      height: Math.max(0, bottom - y),
      src: anchor.src,
      crop: null,
      order: anchor.order,
    }
  })
}

/* ------------------------------------------------------------ the shapes */

type XlsShapeRecord = {
  shapeId: number
  type: number
  flags: number
  simple: Map<number, number>
  complex: Map<number, Uint8Array>
  clientAnchor: Uint8Array | null
  childAnchor: Uint8Array | null
  spgr: { left: number; top: number; right: number; bottom: number } | null
}

type XlsBox = { x: number; y: number; width: number; height: number }
type XlsChartBox = {
  x: number
  y: number
  width: number
  height: number
  row: number
  column: number
  order: number
}
type XlsGroupMap = {
  box: XlsBox
  child: { left: number; top: number; right: number; bottom: number }
}

const XLS_SYSTEM_COLORS: Record<number, string> = {
  64: 'rgb(0, 0, 0)',
  65: 'rgb(255, 255, 255)',
  66: 'rgb(0, 0, 0)',
  67: 'rgb(192, 192, 192)',
  68: 'rgb(128, 128, 128)',
  69: 'rgb(255, 255, 255)',
  70: 'rgb(0, 0, 0)',
  71: 'rgb(128, 128, 128)',
}

function xlsColor(value: number | undefined, palette: string[]): string | null {
  if (value === undefined) return null
  if (((value >>> 24) & 0xff) === 8) {
    const index = value & 0xff
    if (index < 64) return palette[index] ?? null
    return XLS_SYSTEM_COLORS[index] ?? null
  }
  const red = value & 0xff
  const green = (value >>> 8) & 0xff
  const blue = (value >>> 16) & 0xff
  return `rgb(${red}, ${green}, ${blue})`
}

function xlsOptions(record: EscherRecord): {
  simple: Map<number, number>
  complex: Map<number, Uint8Array>
} {
  const simple = new Map<number, number>()
  const complex = new Map<number, Uint8Array>()
  const entries: { id: number; complex: boolean; value: number }[] = []
  let at = 0
  for (let index = 0; index < record.instance; index += 1) {
    if (at + 6 > record.data.length) break
    const property = u16(record.data, at)
    const value = u32(record.data, at + 2)
    at += 6
    entries.push({ id: property & 0x3fff, complex: (property & 0x8000) !== 0, value })
  }
  let dataAt = at
  for (const entry of entries) {
    if (entry.complex) {
      const end = Math.min(record.data.length, dataAt + entry.value)
      complex.set(entry.id, record.data.subarray(dataAt, end))
      dataAt = end
    } else {
      simple.set(entry.id, entry.value)
    }
  }
  return { simple, complex }
}

function xlsShapeRecord(container: EscherRecord): XlsShapeRecord | null {
  const direct = (type: number) => container.children.find((child) => child.type === type)
  const sp = direct(0xf00a)
  if (!sp || sp.data.length < 8) return null
  const options = direct(0xf00b)
  const parsed = options ? xlsOptions(options) : { simple: new Map(), complex: new Map() }
  const spgr = direct(0xf009)
  return {
    shapeId: u32(sp.data, 0),
    type: sp.instance,
    flags: u32(sp.data, 4),
    simple: parsed.simple,
    complex: parsed.complex,
    clientAnchor: direct(0xf010)?.data ?? null,
    childAnchor: direct(0xf00f)?.data ?? null,
    spgr:
      spgr && spgr.data.length >= 16
        ? {
            left: u32(spgr.data, 0),
            top: u32(spgr.data, 4),
            right: u32(spgr.data, 8),
            bottom: u32(spgr.data, 12),
          }
        : null,
  }
}

function childAnchorOf(data: Uint8Array): {
  left: number
  top: number
  right: number
  bottom: number
} | null {
  if (data.length < 16) return null
  return {
    left: u32(data, 0),
    top: u32(data, 4),
    right: u32(data, 8),
    bottom: u32(data, 12),
  }
}

function xlsAnchorBox(
  data: Uint8Array,
  columnWidths: number[],
  rowHeights: number[],
  defaultColumn: number,
  defaultRow: number,
): XlsBox | null {
  const anchor = anchorOf(data)
  if (!anchor) return null
  const xOf = (column: number) => {
    let x = 0
    for (let index = 1; index < column; index += 1) x += columnWidths[index] ?? defaultColumn
    return x
  }
  const yOf = (row: number) => {
    let y = 0
    for (let index = 1; index < row; index += 1) y += rowHeights[index] ?? defaultRow
    return y
  }
  const x =
    xOf(anchor.fromColumn + 1) +
    anchor.fromColumnOffset * (columnWidths[anchor.fromColumn + 1] ?? defaultColumn)
  const y =
    yOf(anchor.fromRow + 1) +
    anchor.fromRowOffset * (rowHeights[anchor.fromRow + 1] ?? defaultRow)
  const right =
    xOf(anchor.toColumn + 1) +
    anchor.toColumnOffset * (columnWidths[anchor.toColumn + 1] ?? defaultColumn)
  const bottom =
    yOf(anchor.toRow + 1) +
    anchor.toRowOffset * (rowHeights[anchor.toRow + 1] ?? defaultRow)
  return { x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) }
}

function mapChildBox(
  child: { left: number; top: number; right: number; bottom: number },
  group: XlsGroupMap,
): XlsBox {
  const width = group.child.right - group.child.left
  const height = group.child.bottom - group.child.top
  const sx = width !== 0 ? group.box.width / width : 1
  const sy = height !== 0 ? group.box.height / height : 1
  return {
    x: group.box.x + (child.left - group.child.left) * sx,
    y: group.box.y + (child.top - group.child.top) * sy,
    width: Math.max(0, (child.right - child.left) * sx),
    height: Math.max(0, (child.bottom - child.top) * sy),
  }
}

function xlsCustomPath(
  complex: Map<number, Uint8Array>,
  simple: Map<number, number>,
  width: number,
  height: number,
): ShapePathCommand[] | null {
  const vertices = complex.get(0x145)
  if (!vertices || vertices.length < 14) return null
  const count = Math.min(u16(vertices, 0), Math.floor((vertices.length - 6) / 8))
  if (count < 2) return null

  const points: { x: number; y: number }[] = []
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let index = 0; index < count; index += 1) {
    const at = 6 + index * 8
    const rawX = u32(vertices, at)
    const rawY = u32(vertices, at + 4)
    const x = rawX >= 0x80000000 ? rawX - 0x100000000 : rawX
    const y = rawY >= 0x80000000 ? rawY - 0x100000000 : rawY
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue
    points.push({ x, y })
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  if (points.length < 2) return null

  const left = simple.get(0x140) ?? minX
  const top = simple.get(0x141) ?? minY
  const right = simple.get(0x142) ?? maxX
  const bottom = simple.get(0x143) ?? maxY
  const spanX = right - left || 1
  const spanY = bottom - top || 1
  const map = (point: { x: number; y: number }) => ({
    x: ((point.x - left) / spanX) * width,
    y: ((point.y - top) / spanY) * height,
  })

  const commands: ShapePathCommand[] = []
  let cursor = 0
  const first = map(points[cursor++]!)
  commands.push({ type: 'move', x: first.x, y: first.y })
  let parsedSegments = false
  const segments = complex.get(0x146)
  if (segments && segments.length >= 10) {
    let valid = true
    for (let at = 8; at + 2 <= segments.length; at += 2) {
      const word = u16(segments, at)
      if (word === 0x8000) break
      if (word === 0x0001) {
        if (cursor + 1 > points.length) {
          valid = false
          break
        }
        const point = map(points[cursor++]!)
        commands.push({ type: 'line', x: point.x, y: point.y })
        parsedSegments = true
      } else if (word === 0x2001) {
        if (cursor + 3 > points.length) {
          valid = false
          break
        }
        const c1 = map(points[cursor++]!)
        const c2 = map(points[cursor++]!)
        const end = map(points[cursor++]!)
        commands.push({
          type: 'curve',
          x1: c1.x,
          y1: c1.y,
          x2: c2.x,
          y2: c2.y,
          x: end.x,
          y: end.y,
        })
        parsedSegments = true
      } else {
        valid = false
        break
      }
    }
    if (!valid) parsedSegments = false
  }

  if (!parsedSegments || commands.length === 1) {
    commands.length = 0
    const start = map(points[0]!)
    commands.push({ type: 'move', x: start.x, y: start.y })
    for (let index = 1; index < points.length; index += 1) {
      const point = map(points[index]!)
      commands.push({ type: 'line', x: point.x, y: point.y })
    }
  }
  return commands
}

function readXlsShapes(
  drawing: Uint8Array,
  columnWidths: number[],
  rowHeights: number[],
  defaultColumn: number,
  defaultRow: number,
  palette: string[],
  blips: XlsBlip[],
  noteIds: Set<number>,
  shapeTexts: Map<number, string>,
  chartIds: Set<number>,
): { shapes: SheetShape[]; skipped: number; chartBoxes: Map<number, XlsChartBox> } {
  const shapes: SheetShape[] = []
  const controls: SheetShape[] = []
  const chartBoxes = new Map<number, XlsChartBox>()
  let skipped = 0

  const locating = (x: number, y: number): { row: number; column: number } => {
    let column = 1
    let left = 0
    while (column < columnWidths.length && x >= left + (columnWidths[column] ?? defaultColumn)) {
      left += columnWidths[column] ?? defaultColumn
      column += 1
    }
    let row = 1
    let top = 0
    while (row < rowHeights.length && y >= top + (rowHeights[row] ?? defaultRow)) {
      top += rowHeights[row] ?? defaultRow
      row += 1
    }
    return { row, column }
  }

  const emit = (info: XlsShapeRecord, box: XlsBox, order: number) => {
    const chartId = chartIds.has(info.shapeId & 0x3ff)
      ? info.shapeId & 0x3ff
      : chartIds.has(info.shapeId & 0x7ff)
        ? info.shapeId & 0x7ff
        : null
    if (chartId !== null) {
      const cell = locating(box.x, box.y)
      chartBoxes.set(chartId, { ...box, row: cell.row, column: cell.column, order })
      return
    }
    if (noteIds.has(info.shapeId & 0x3ff) || noteIds.has(info.shapeId & 0x7ff)) return

    let kind: SheetShape['kind']
    let round = 0
    let path: ShapePathCommand[] | undefined
    switch (info.type) {
      case 1:
        kind = 'rectangle'
        break
      case 2:
        kind = 'rectangle'
        round = 0.16667
        break
      case 3:
        kind = 'ellipse'
        break
      case 5:
        kind = 'path'
        path = [
          { type: 'move', x: box.width / 2, y: 0 },
          { type: 'line', x: box.width, y: box.height },
          { type: 'line', x: 0, y: box.height },
          { type: 'line', x: box.width / 2, y: 0 },
        ]
        break
      case 20:
        kind = 'line'
        break
      case 0: {
        const custom = xlsCustomPath(info.complex, info.simple, box.width, box.height)
        if (!custom) {
          skipped += 1
          return
        }
        kind = 'path'
        path = custom
        break
      }
      case 75:
        // PictureFrame: the picture reader draws these through Sheet.images.
        return
      case 201:
      case 202:
        kind = 'rectangle'
        break
      default:
        skipped += 1
        return
    }

    const fillType = info.simple.get(0x180)
    const foreground = xlsColor(info.simple.get(0x181), palette)
    let bitmap: PatternBitmap | undefined
    if (fillType === 1) {
      const pib = info.simple.get(0x186)
      if (pib !== undefined && pib > 0) bitmap = blips[pib - 1]?.pattern
      if (!bitmap) {
        const inline = info.complex.get(0x186)
        if (inline && inline.length >= 8) {
          bitmap = readBlipRecord(u16(inline, 2), u16(inline, 0) >>> 4, inline.subarray(8)).pattern
        }
      }
    }
    const patternFill =
      fillType === 1
        ? resolvePatternFill(
            bitmap ? 'bitmap' : 'lightGray',
            foreground,
            xlsColor(info.simple.get(0x183), palette),
          )
        : null
    if (patternFill?.fillPattern && bitmap) patternFill.fillPattern.bitmap = bitmap
    const fill = fillType === 1 ? (patternFill?.fill ?? null) : foreground
    const hasLineColor = info.simple.has(0x1c0)
    const lineColor = hasLineColor
      ? xlsColor(info.simple.get(0x1c0), palette)
      : 'rgb(0, 0, 0)'
    const rawWidth = info.simple.get(0x1cb)
    const line = lineColor
      ? {
          color: lineColor,
          width: rawWidth && rawWidth > 0 ? Math.max(1, rawWidth / 9525) : 1,
        }
      : null

    const value =
      (shapeTexts.get(info.shapeId & 0x3ff) ?? shapeTexts.get(info.shapeId & 0x7ff))?.trim() ?? ''
    const text =
      value === ''
        ? null
        : {
            value,
            size: 11,
            bold: false,
            italic: false,
            color: 'rgb(0, 0, 0)',
            align: 'center' as const,
            wrap: info.type === 202,
          }
    const rotationValue = info.simple.get(0x4)
    const rotation =
      rotationValue === undefined ? 0 : (((rotationValue >>> 16) << 16) >> 16)
    const cell = locating(box.x, box.y)

    const shape: SheetShape = {
      fromRow: cell.row,
      fromColumn: cell.column,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      order,
      kind,
      ...(path ? { path } : {}),
      round: kind === 'rectangle' ? round * Math.min(box.width, box.height) : 0,
      fill,
      ...(patternFill?.fillPattern ? { fillPattern: patternFill.fillPattern } : {}),
      gradient: null,
      line,
      head: false,
      tail: false,
      flipH: (info.flags & 0x40) !== 0,
      flipV: (info.flags & 0x80) !== 0,
      rotation,
      text,
      pointer: null,
    }
    if (info.type === 201) controls.push(shape)
    else shapes.push(shape)
  }

  let sequence = 0
  const visit = (container: EscherRecord, parent: XlsGroupMap | null) => {
    let current = parent
    for (const child of container.children) {
      if (child.type === 0xf003) {
        visit(child, current)
        continue
      }
      if (child.type !== 0xf004) continue
      const order = sequence++
      const info = xlsShapeRecord(child)
      if (!info) continue

      if ((info.flags & 0x1) !== 0) {
        const box = info.clientAnchor
          ? xlsAnchorBox(info.clientAnchor, columnWidths, rowHeights, defaultColumn, defaultRow)
          : info.childAnchor && current
            ? (() => {
                const childBox = childAnchorOf(info.childAnchor)
                return childBox ? mapChildBox(childBox, current) : null
              })()
            : null
        if (box && info.spgr) current = { box, child: info.spgr }
        continue
      }

      let box: XlsBox | null = null
      if (info.clientAnchor) {
        box = xlsAnchorBox(info.clientAnchor, columnWidths, rowHeights, defaultColumn, defaultRow)
      } else if (info.childAnchor && current) {
        const childBox = childAnchorOf(info.childAnchor)
        if (childBox) box = mapChildBox(childBox, current)
      }
      if (!box) {
        skipped += 1
        continue
      }
      if (shapes.length + controls.length + chartBoxes.size >= LIMITS.pictures) {
        overLimit('shape', LIMITS.pictures)
      }
      emit(info, box, order)
    }
  }

  for (const root of parseEscher(drawing)) {
    if (root.type !== 0xf002) continue
    for (const child of root.children) {
      if (child.type === 0xf003) visit(child, null)
    }
  }
  return {
    shapes: [
      ...shapes,
      ...controls.map((shape, index) => ({ ...shape, order: sequence + index })),
    ],
    skipped,
    chartBoxes,
  }
}

/* --------------------------------------------------------------- the stream */

async function* walk(
  stream: Uint8Array,
  from = 0,
  signal?: AbortSignal,
): AsyncGenerator<BiffRecord> {
  const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength)
  const check = createYielder(signal)

  let at = from
  while (at + 4 <= stream.length) {
    const pause = check()
    if (pause) await pause
    const id = view.getUint16(at, true)
    const length = view.getUint16(at + 2, true)
    const start = at + 4
    if (start + length > stream.length) break
    yield { id, data: stream.subarray(start, start + length) }
    at = start + length
  }
  throwIfAborted(signal)
}

/* ------------------------------------------------------------ shared strings */

async function readSst(
  segments: Uint8Array[],
  fonts: Font[],
  palette: string[],
  signal?: AbortSignal,
): Promise<SharedString[]> {
  let seg = 0
  let pos = 0
  const check = createYielder(signal)

  const advance = () => {
    seg += 1
    pos = 0
  }
  const settle = () => {
    while (seg < segments.length && pos >= segments[seg].length) advance()
  }
  const byte = () => {
    settle()
    if (seg >= segments.length) return 0
    return segments[seg][pos++]
  }
  const short = () => byte() | (byte() << 8)
  const long = () => short() | (short() << 16)

  const stringByte = (): number | null => {
    if (seg >= segments.length) return null
    if (pos >= segments[seg].length) {
      advance()
      settle()
      if (seg >= segments.length) return null
      // A continue record resumes this string with a fresh option byte.
      pos = 1
    }
    return segments[seg][pos++] ?? null
  }
  const stringShort = () => {
    const low = stringByte()
    const high = stringByte()
    return (low ?? 0) | ((high ?? 0) << 8)
  }
  const skipString = (count: number) => {
    let left = count
    while (left > 0) {
      if (seg >= segments.length) return
      if (pos >= segments[seg].length) {
        advance()
        settle()
        if (seg >= segments.length) return
        pos = 1
      }
      const take = Math.min(left, segments[seg].length - pos)
      pos += take
      left -= take
    }
  }

  long() // total references
  const unique = long()
  if (unique > LIMITS.sharedStrings) overLimit('shared string', LIMITS.sharedStrings)

  const out: SharedString[] = []

  for (let index = 0; index < unique; index += 1) {
    const pause = check()
    if (pause) await pause
    const length = short()
    let flags = byte()
    const rich = (flags & 0x08) !== 0
    const farEast = (flags & 0x04) !== 0
    const runs = rich ? short() : 0
    const phonetic = farEast ? long() : 0

    let wide = (flags & 0x01) !== 0
    let text = ''
    let left = length

    while (left > 0) {
      settle()
      if (seg >= segments.length) break
      if (pos === 0) {
        flags = segments[seg][0]
        wide = (flags & 0x01) !== 0
        pos = 1
      }

      const available = segments[seg].length - pos
      if (wide) {
        const take = Math.min(left, Math.floor(available / 2))
        for (let at = 0; at < take; at += 1) {
          if ((at & 0x03ff) === 0x03ff) {
            const pause = check()
            if (pause) await pause
          }
          text += String.fromCharCode(segments[seg][pos] | (segments[seg][pos + 1] << 8))
          pos += 2
        }
        left -= take
      } else {
        const take = Math.min(left, available)
        for (let at = 0; at < take; at += 1) {
          if ((at & 0x03ff) === 0x03ff) {
            const pause = check()
            if (pause) await pause
          }
          text += String.fromCharCode(segments[seg][pos++])
        }
        left -= take
      }

      if (left > 0) {
        // A continuation starts with a fresh option byte for the rest.
        advance()
        if (seg >= segments.length) break
        flags = segments[seg][pos]
        wide = (flags & 0x01) !== 0
        pos += 1
      }
    }

    const formatRuns: SstFormatRun[] = []
    for (let run = 0; run < runs; run += 1) {
      if ((run & 0x03ff) === 0x03ff) {
        const pause = check()
        if (pause) await pause
      }
      formatRuns.push({ ich: stringShort(), ifnt: stringShort() })
    }
    if (phonetic > 0) skipString(phonetic)
    out.push({ text, runs: sharedTextRuns(text, formatRuns, fonts, palette) })
  }

  return out
}

/** Slices a rich shared string at its format runs and resolves each run's font. */
function sharedTextRuns(
  text: string,
  formatRuns: SstFormatRun[],
  fonts: Font[],
  palette: string[],
): TextRun[] | null {
  if (text.length === 0 || formatRuns.length === 0) return null
  const ordered: SstFormatRun[] = []
  let previous = -1
  for (const run of formatRuns) {
    if (run.ich <= previous || run.ich >= text.length) continue
    ordered.push(run)
    previous = run.ich
  }
  if (ordered.length === 0) return null

  const segments: TextRun[] = []
  if (ordered[0]!.ich > 0) segments.push({ text: text.slice(0, ordered[0]!.ich) })
  for (let index = 0; index < ordered.length; index += 1) {
    const run = ordered[index]!
    const end = index + 1 < ordered.length ? ordered[index + 1]!.ich : text.length
    const chunk = text.slice(run.ich, end)
    if (chunk === '') continue
    const font = fonts[run.ifnt]
    if (!font) {
      segments.push({ text: chunk })
      continue
    }
    segments.push({
      text: chunk,
      ...(font.bold ? { bold: true } : {}),
      ...(font.italic ? { italic: true } : {}),
      ...(font.underline ? { underline: true } : {}),
      ...(font.strike ? { strike: true } : {}),
      size: font.size,
      color: colour(font.colorIndex, palette),
    })
  }
  return segments.length > 1 ? segments : null
}

/* ------------------------------------------------------------------ decoding */

/** A workbook name: one length byte, one flags byte, then the characters. */
function byteString(data: Uint8Array, from: number): string {
  const length = data[from] ?? 0
  const flags = data[from + 1] ?? 0
  let at = from + 2
  let text = ''

  if ((flags & 0x01) === 0) {
    for (let index = 0; index < length; index += 1) text += String.fromCharCode(data[at + index] ?? 0)
    return text
  }

  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode((data[at] ?? 0) | ((data[at + 1] ?? 0) << 8))
    at += 2
  }
  return text
}

function shortString(data: Uint8Array, from: number): string {
  const length = u16(data, from)
  const flags = data[from + 2] ?? 0
  let at = from + 3
  let text = ''

  if ((flags & 0x01) === 0) {
    for (let index = 0; index < length; index += 1) text += String.fromCharCode(data[at + index] ?? 0)
    return text
  }

  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode(data[at] | ((data[at + 1] ?? 0) << 8))
    at += 2
  }
  return text
}

/** The built-in `_FilterDatabase` name's range, when the NAME record carries one. */
function filterDatabase(data: Uint8Array): { sheetIndex: number; range: MergeRange } | null {
  if (data.length < 16 || (u16(data, 0) & 0x20) === 0) return null

  const nameLength = data[3] ?? 0
  const formulaLength = u16(data, 4)
  const sheetIndex = u16(data, 8)
  const unicode = data[14] ?? 0
  const wide = (unicode & 0x01) !== 0
  const code = wide ? u16(data, 15) : (data[15] ?? 0)
  if (code !== 0x0d) return null

  const start = 15 + nameLength * (wide ? 2 : 1)
  if (formulaLength < 11 || start + formulaLength > data.length) return null
  const formula = data.subarray(start, start + formulaLength)
  if (formula[0] !== 0x3b) return null

  const range = {
    r1: u16(formula, 3) + 1,
    c1: (u16(formula, 7) & 0xff) + 1,
    r2: u16(formula, 5) + 1,
    c2: (u16(formula, 9) & 0xff) + 1,
  }
  if (range.r1 > range.r2 || range.c1 > range.c2) return null
  return { sheetIndex, range }
}

/** The object type and id in the first `ftCmo` subrecord of an OBJ record. */
function objectInfo(data: Uint8Array): { type: number; objectId: number } | null {
  if (data.length < 10 || u16(data, 0) !== 0x0015) return null
  return { type: u16(data, 4), objectId: u16(data, 6) }
}

/** A BIFF8 NOTE record's cell position, object id and author. */
function readNote(
  data: Uint8Array,
): { row: number; column: number; objectId: number; author: string } | null {
  if (data.length < 8) return null
  const row = u16(data, 0)
  const column = u16(data, 2)
  const objectId = u16(data, 6)
  let author = ''
  if (data.length >= 11) {
    const length = u16(data, 8)
    const wide = (data[10]! & 0x01) !== 0
    let at = 11
    for (let count = 0; count < length; count += 1) {
      if (wide) {
        author += String.fromCharCode(u16(data, at))
        at += 2
      } else {
        author += String.fromCharCode(data[at] ?? 0)
        at += 1
      }
    }
  }
  return { row, column, objectId, author: author.trim() }
}

/** A double stored as its top thirty bits, plus two flag bits. */
export function rkNumber(rk: number): number {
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

function u16(data: Uint8Array, at: number): number {
  return (data[at] ?? 0) | ((data[at + 1] ?? 0) << 8)
}

function u32(data: Uint8Array, at: number): number {
  return (u16(data, at) | (u16(data, at + 2) << 16)) >>> 0
}

function i32(data: Uint8Array, at: number): number {
  const value = u32(data, at)
  return value > 0x7fffffff ? value - 0x100000000 : value
}

function f64(data: Uint8Array, at: number): number {
  return new DataView(data.buffer, data.byteOffset + at, 8).getFloat64(0, true)
}

/** An index into the file palette. Anything outside it is black. */
function colour(index: number, palette: string[]): string {
  return palette[index] ?? 'rgb(0, 0, 0)'
}

/** A fill colour index: the file's palette plus the default foreground/background entries. */
function fillColour(index: number, palette: string[]): string | null {
  if (index === 0x40) return 'rgb(0, 0, 0)'
  if (index === 0x41) return 'rgb(255, 255, 255)'
  if (index < 1 || index >= palette.length) return null
  return palette[index] ?? null
}

/** The four borders, from the line style and colour fields of an XF record. */
function sides(lines: number, coloursField: number, palette: string[]): ResolvedStyle['border'] {
  const left = lines & 0x0f
  const right = (lines >>> 4) & 0x0f
  const top = (lines >>> 8) & 0x0f
  const bottom = (lines >>> 12) & 0x0f
  const colours = {
    left: colour((lines >>> 16) & 0x7f, palette),
    right: colour((lines >>> 23) & 0x7f, palette),
    top: colour(coloursField & 0x7f, palette),
    bottom: colour((coloursField >>> 7) & 0x7f, palette),
  }

  const width = (style: number) => (style === 0 ? 0 : style <= 1 ? 1 : style <= 5 ? 2 : 3)
  const lineWidth: Record<number, number> = { 1: 1, 2: 2, 3: 1, 4: 1, 5: 3, 6: 3, 7: 1, 8: 2, 9: 1, 10: 2, 11: 1, 12: 2, 13: 1 }
  const lineDash: Record<number, 'dashed' | 'dotted' | 'double'> = {
    3: 'dashed', 8: 'dashed', 9: 'dashed', 10: 'dashed', 11: 'dashed', 12: 'dashed', 13: 'dashed',
    4: 'dotted', 6: 'double',
  }
  const side = (style: number, color: string) => {
    const dash = lineDash[style]
    return style
      ? { color, width: lineWidth[style] ?? width(style), ...(dash ? { dash } : {}) }
      : undefined
  }

  return {
    left: side(left, colours.left),
    right: side(right, colours.right),
    top: side(top, colours.top),
    bottom: side(bottom, colours.bottom),
  }
}

function errorText(code: number): string {
  const errors = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A']
  return errors[code] ?? '#VALUE!'
}

function horizontal(bits: number): ResolvedStyle['align'] {
  if (bits === 1) return 'left'
  if (bits === 2) return 'center'
  if (bits === 3) return 'right'
  return null
}

function vertical(bits: number): ResolvedStyle['valign'] {
  if (bits === 0) return 'top'
  if (bits === 1) return 'middle'
  if (bits === 2) return 'bottom'
  return null
}

function fill(sized: Map<number, number>, count: number, fallback: number): number[] {
  const out = new Array<number>(count + 1).fill(fallback)
  for (const [index, value] of sized) if (index <= count) out[index] = value
  return out
}

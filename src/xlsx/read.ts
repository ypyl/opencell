import { LIMITS, notAWorkbook, overLimit } from '../limits'
import { formatCell } from '../number/format'
import { DEFAULT_STYLE, fontStack, lineHeightFor, type ResolvedStyle } from '../model/style'
import {
  cellKey,
  clampRange,
  sameRange,
  type Cell,
  type MergeRange,
  type Sheet,
  type TextRun,
  type Workbook,
  type SheetTable,
} from '../model/types'
import { readZip, type Zip } from '../zip/zip'
import { DEFAULT_THEME, readThemeColors, readThemeFonts, resolveColor, type ThemeScheme } from './theme'
import { readImages } from './images'
import { readDefinedNames, readLinks, type DefinedNames } from './links'
import { readComments } from './comments'
import { readConditional, resolveReferences, resolveScales } from './conditional'
import { readAutoFilter } from './autofilter'
import { readCharts } from './charts'
import { readShapes } from './shapes'
import { placeCharts, placeImages, placeShapes } from './place'
import { readTables } from './tables'
import { NO_STYLES, readStyles, type Styles } from './styles'
import { readValidations } from './validations'
import { createYielder, throwIfAborted, yieldToMain } from '../cooperative'
import {
  decodeEscapedText,
  decodeEscapedTextAsync,
  scanSheetData,
  splitSheetData,
  type ScannedCell,
  type ScannedRow,
} from './sheet-data'
import {
  readSharedStrings,
  richTextFromXml,
  richTextFromXmlAsync,
  type Shared,
} from './shared-strings'
import { COOPERATIVE_TEXT_CHUNK } from '../cooperative'
import { columnWidthPixels, type FontSpec } from '../model/metrics'
import { parseXmlDocument } from './xml'
import { readXlsb } from '../xlsb/read'

const RELATIONSHIP_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

/** An empty sheet still draws a usable area, so the grid is never a blank box. */
const DEFAULT_ROWS = 100
const DEFAULT_COLUMNS = 26
const DEFAULT_ROW_PX = 24

export type ReadOptions = {
  /**
   * Measures text in the cell's own size and weight, for a wrapped row. The
   * default uses a canvas where one exists and seven pixels a character where it
   * does not, which is every test.
   */
  measureText?: (text: string, sizePx: number, bold: boolean, family?: string | null) => number
  /** Stops a long read when a newer file choice replaces it. */
  signal?: AbortSignal
}

export async function readXlsx(
  bytes: Uint8Array,
  options: ReadOptions = {},
): Promise<Workbook> {
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)
  throwIfAborted(options.signal)

  const zip = readZip(bytes)
  if (zip.entries.has('xl/workbook.bin')) return readXlsb(bytes, options)
  if (!zip.entries.has('xl/workbook.xml')) notAWorkbook('it has no workbook part')

  const document = parseXml(await readPart(zip, 'xl/workbook.xml'))
  const definedNames = readDefinedNames(document)
  const relationships = await readRelationships(zip)
  const hasExternalLinks = descendants(document, 'externalReference').length > 0

  const date1904 = isOn(propertyOf(document, 'date1904'))
  const themeDocument = await optionalXml(zip, 'xl/theme/theme1.xml')
  const theme = readThemeColors(themeDocument) ?? DEFAULT_THEME
  const themeFonts = readThemeFonts(themeDocument)
  const strings = sharedStrings(zip, theme, options.signal)
  const stylesDocument = await optionalXml(zip, 'xl/styles.xml')
  const styles = readStyles(stylesDocument, theme, themeFonts)

  const nodes = descendants(document, 'sheet')
  if (nodes.length === 0) notAWorkbook('it has no sheets')
  if (nodes.length > LIMITS.sheets) overLimit('sheet', LIMITS.sheets)

  const activeTabAttribute = descendants(document, 'workbookView')[0]?.getAttribute('activeTab')
  const namedActive = activeTabAttribute === null || activeTabAttribute === undefined ? null : Number(activeTabAttribute)
  const activeTab = namedActive !== null && Number.isInteger(namedActive) && namedActive >= 0 ? namedActive : null
  let activeSheet: number | undefined
  let nodeIndex = -1
  const sheets: Sheet[] = []
  for (const node of nodes) {
    nodeIndex += 1
    const name = decodeEscapedText(node.getAttribute('name') ?? 'Sheet')
    const relationshipId = node.getAttribute('r:id') ?? node.getAttributeNS(RELATIONSHIP_NS, 'id')
    // A macro sheet in some producers is listed without a part to read; it has no
    // worksheet cells to show, so skip it rather than refusing the workbook.
    if (!relationshipId) continue
    const target = relationships.get(relationshipId)
    if (!target) notAWorkbook(`sheet ${name} has no part`)

    const state = node.getAttribute('state')
    sheets.push(
      await readSheet(
        zip,
        target,
        strings,
        name,
        state === 'hidden' || state === 'veryHidden',
        styles,
        date1904,
        options.measureText ?? defaultMeasure,
        theme,
        stylesDocument,
        definedNames,
        nodeIndex,
        options.signal,
      ),
    )
    if (nodeIndex === activeTab) activeSheet = sheets.length - 1
  }

  if (sheets.length === 0) notAWorkbook('it has no sheets')
  resolveReferences(sheets)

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
    date1904,
    ...(activeSheet !== undefined ? { activeSheet } : {}),
    ...(hasExternalLinks ? { hasExternalLinks: true } : {}),
  }
}

type SharedStrings = () => Promise<Shared[]>

function sharedStrings(zip: Zip, theme: ThemeScheme, signal: AbortSignal | undefined): SharedStrings {
  let loaded: Shared[] | null = null
  return async () => {
    if (loaded) return loaded
    if (!zip.entries.has('xl/sharedStrings.xml')) {
      loaded = []
      return loaded
    }

    const xml = await readPart(zip, 'xl/sharedStrings.xml')
    throwIfAborted(signal)
    if (xml.length > 1_000_000) {
      await yieldToMain()
      throwIfAborted(signal)
    }
    loaded = await readSharedStrings(xml, theme, signal)
    return loaded
  }
}

/**
 * The runs of a string. A string written as one `<t>` has no runs and costs nothing; one
 * split into `<r>` elements carries the typeface each run states.
 */
function richText(node: Element, theme: ThemeScheme): Shared {
  const runs = [...node.children].filter((child) => child.localName === 'r')
  if (runs.length === 0) {
    const text = [...node.children]
      .filter((child) => child.localName === 't')
      .map((child) => decodeEscapedText(child.textContent ?? ''))
      .join('')
    return { text, runs: null }
  }

  const parsed: TextRun[] = runs.map((run) => {
    const properties = [...run.children].find((child) => child.localName === 'rPr')
    const text = [...run.children]
      .filter((child) => child.localName === 't')
      .map((child) => decodeEscapedText(child.textContent ?? ''))
      .join('')
    if (!properties) return { text }

    const flag = (name: string) => {
      const node = [...properties.children].find((child) => child.localName === name)
      if (!node) return undefined
      const value = node.getAttribute('val')
      return value === null || isOn(value)
    }
    const size = Number([...properties.children].find((child) => child.localName === 'sz')?.getAttribute('val'))
    const colorNode = [...properties.children].find((child) => child.localName === 'color')
    const color = colorNode
      ? resolveColor(
          {
            rgb: colorNode.getAttribute('rgb') ?? undefined,
            theme: colorNode.getAttribute('theme') ?? undefined,
            indexed: colorNode.getAttribute('indexed') ?? undefined,
            tint: colorNode.getAttribute('tint') ?? undefined,
          },
          theme,
        )
      : null

    return {
      text,
      bold: flag('b'),
      italic: flag('i'),
      underline: flag('u') ?? undefined,
      strike: flag('strike') ?? undefined,
      size: Number.isFinite(size) && size > 0 ? size : undefined,
      color: color ?? undefined,
    }
  })

  const text = parsed.map((run) => run.text).join('')
  return { text, runs: parsed.length > 1 ? parsed : null }
}

async function readSheet(
  zip: Zip,
  part: string,
  strings: SharedStrings,
  name: string,
  hidden: boolean,
  styles: Styles,
  date1904: boolean,
  measureText: (text: string, sizePx: number, bold: boolean, family?: string | null) => number,
  theme: ThemeScheme,
  stylesDocument: Document | null,
  definedNames: DefinedNames,
  sheetIndex: number,
  signal: AbortSignal | undefined,
): Promise<Sheet> {
  const xml = await readPart(zip, part)
  if (xml.length > 1_000_000) await yieldToMain()
  throwIfAborted(signal)
  const range = splitSheetData(xml)
  const document = parseXml(range.metadata)
  const cells = new Map<string, Cell>()
  const painted = new Map<string, number>()
  const table = await strings()
  const formats = sheetFormat(document, styles.defaultFont)
  const hiddenColumns: number[] = []
  const hiddenRows: number[] = []
  const columnWidths = new Map<number, number>()
  const columnStyles = new Map<number, number>()
  for (const column of descendants(document, 'col')) {
    const width = Number(column.getAttribute('width'))
    const min = Number(column.getAttribute('min'))
    const max = Number(column.getAttribute('max'))
    if (!Number.isFinite(min) || !Number.isFinite(max)) continue
    const first = Math.max(1, Math.ceil(min))
    const last = Math.min(LIMITS.columns, Math.floor(max))
    if (first > last) continue
    const styleAttr = column.getAttribute('style')
    const styleIndex = styleAttr !== null && Number.isFinite(Number(styleAttr)) ? styles.forCell(Number(styleAttr)) : null
    const hasWidth = Number.isFinite(width) && width > 0
    const pixels = hasWidth ? columnWidthPixels(width, styles.defaultFont) : 0
    const hidden = isOn(column.getAttribute('hidden'))
    for (let index = first; index <= last; index += 1) {
      if (styleIndex !== null) columnStyles.set(index, styleIndex)
      if (hidden) hiddenColumns.push(index)
      else if (hasWidth) columnWidths.set(index, pixels)
    }
  }

  const rowHeights = new Map<number, number>()
  const rowStyles = new Map<number, number>()
  const fixedRows = new Set<number>()
  const wrappedCells: {
    row: number
    column: number
    text: string
    style: ResolvedStyle
  }[] = []
  let row = 0
  let previousColumn = 0
  let rowCount = 0
  let columnCount = 0
  let count = 0

  const addRow = (rowInfo: ScannedRow) => {
    const declaredRow = rowInfo.number
    row = declaredRow ? Number(declaredRow) : row + 1
    if (row > LIMITS.rows) overLimit('row', LIMITS.rows)

    if (isOn(rowInfo.hidden)) hiddenRows.push(row)
    if (rowInfo.style !== null && rowInfo.style !== undefined && Number.isFinite(Number(rowInfo.style))) {
      if (rowInfo.customFormat === null || rowInfo.customFormat === undefined || isOn(rowInfo.customFormat)) {
        rowStyles.set(row, styles.forCell(Number(rowInfo.style)))
      }
    }

    const height = Number(rowInfo.height)
    if (Number.isFinite(height) && height > 0) {
      rowHeights.set(row, Math.round(height * (4 / 3)))
      fixedRows.add(row)
    }
    if (row > rowCount) rowCount = row
    previousColumn = 0
  }

  const addCell = (
    reference: string | null,
    decoded: { cell: Cell; wrapped: boolean } | null,
    paintedStyle: number | null,
  ) => {
    const column = cellColumn(reference) ?? previousColumn + 1
    previousColumn = column
    if (column > LIMITS.columns) overLimit('column', LIMITS.columns)
    if (column > columnCount) columnCount = column

    if (!decoded) {
      // A cell with a style and no value is how a workbook paints a range, so it is
      // kept for its fill and its border. It holds no value and blocks nothing.
      if (paintedStyle !== null) {
        painted.set(cellKey(row, column), styles.forCell(paintedStyle))
        count += 1
        if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)
      }
      return
    }

    count += 1
    if (count > LIMITS.cellsPerSheet) overLimit('cell', LIMITS.cellsPerSheet)

    cells.set(cellKey(row, column), decoded.cell)
    // A wrapped cell, or one whose text carries a line break, wraps its value
    // and grows the row; otherwise the value stays on one line.
    if (decoded.wrapped || decoded.cell.display.includes('\n')) {
      const style = styles.list[decoded.cell.style] ?? DEFAULT_STYLE
      wrappedCells.push({ row, column, text: decoded.cell.display, style })
    }
  }

  if (range.matched) {
    await scanSheetData(
      xml,
      range.dataStart,
      range.dataEnd,
      addRow,
      (cell) => {
        const paintedStyle = cell.style !== null && cell.childCount === 0 ? Number(cell.style) : null
        const decoded = decodeCell(cell, table, styles, date1904, theme, signal)
        if (decoded instanceof Promise) {
          return decoded.then((value) => addCell(cell.reference, value, paintedStyle))
        }
        addCell(cell.reference, decoded, paintedStyle)
      },
      { signal },
    )
  } else {
    const check = createYielder(signal)
    for (const rowNode of descendants(document, 'row')) {
      const rowPause = check()
      if (rowPause) await rowPause
      addRow({
        number: rowNode.getAttribute('r'),
        hidden: rowNode.getAttribute('hidden'),
        height: rowNode.getAttribute('ht'),
        style: rowNode.getAttribute('s'),
        customFormat: rowNode.getAttribute('customFormat'),
      })
      for (const cellNode of descendants(rowNode, 'c')) {
        const cellPause = check()
        if (cellPause) await cellPause
        const style = cellNode.getAttribute('s')
        addCell(
          cellNode.getAttribute('r'),
          decodeDomCell(cellNode, table, styles, date1904, theme),
          style !== null && cellNode.children.length === 0 ? Number(style) : null,
        )
      }
    }
  }
  throwIfAborted(signal)

  rowCount = maxOf(rowHeights.keys(), rowCount, DEFAULT_ROWS)
  columnCount = maxOf(columnWidths.keys(), columnCount, DEFAULT_COLUMNS)
  const merges = readMerges(document, rowCount, columnCount)

  const columnPixels = widths(columnWidths, columnCount, formats.columnPx)
  const hiddenColumnSet = new Set(hiddenColumns)
  const hiddenRowSet = new Set(hiddenRows)
  const growCheck = createYielder(signal)
  for (const wrapped of wrappedCells) {
    throwIfAborted(signal)
    if (fixedRows.has(wrapped.row)) continue
    const merge = merges.find(
      (range) =>
        wrapped.row >= range.r1 &&
        wrapped.row <= range.r2 &&
        wrapped.column >= range.c1 &&
        wrapped.column <= range.c2,
    )
    if (merge && (merge.r1 !== wrapped.row || merge.c1 !== wrapped.column)) continue
    let width = columnPixels[wrapped.column] ?? formats.columnPx
    let otherRowsHeight = 0
    if (merge) {
      width = 0
      for (let column = merge.c1; column <= merge.c2; column += 1) {
        if (hiddenColumnSet.has(column)) continue
        width += columnPixels[column] ?? formats.columnPx
      }
      for (let row = merge.r1 + 1; row <= merge.r2; row += 1) {
        if (hiddenRowSet.has(row)) continue
        otherRowsHeight += rowHeights.get(row) ?? formats.rowPx
      }
    }
    growRow(
      rowHeights,
      wrapped.row,
      wrapped.text,
      width,
      wrapped.style,
      measureText,
      formats.rowPx,
      otherRowsHeight,
    )
    const pause = growCheck()
    if (pause) await pause
  }
  throwIfAborted(signal)
  const rowPixels = heights(rowHeights, rowCount, formats.rowPx)
  const images = placeImages(await readImages(zip, part), columnPixels, rowPixels)
  for (const [key, link] of await readLinks(zip, part, document, definedNames, sheetIndex)) {
    const linked = cells.get(key)
    if (!linked) continue
    if (link.kind === 'external') linked.link = link.url
    else linked.internalLink = { sheet: link.sheet, row: link.row, column: link.column }
  }

  const comments = await readComments(zip, part)
  let validations: Map<string, import('../model/types').CellValidation>
  try {
    validations = readValidations(document, cells, rowCount, columnCount)
  } catch {
    validations = new Map()
  }
  const autoFilter = readAutoFilter(document)
  const tables = await readTables(zip, part, stylesDocument, theme)
  const autoFilters = collectFilters(autoFilter, tables, rowCount, columnCount)
  const charts = placeCharts(await readCharts(zip, part, theme), columnPixels, rowPixels)
  const shapesRead = await readShapes(zip, part, theme)
  const shapes = placeShapes(shapesRead.shapes, columnPixels, rowPixels)
  const conditional = resolveScales(
    readConditional(document, stylesDocument, theme),
    cells,
    date1904,
  )

  return {
    name,
    part,
    hidden,
    rowCount,
    columnCount,
    columnWidths: columnPixels,
    rowHeights: rowPixels,
    cells,
    merges,
    frozen: readFrozen(document, rowCount, columnCount),
    hiddenRows,
    hiddenColumns,
    images,
    charts,
    shapes,
    skippedShapes: shapesRead.skipped,
    painted,
    tables,
    tabColor: tabColour(document, theme),
    protected: sheetProtected(document),
    gridlines: gridlinesShown(document),
    zoom: zoomOf(document),
    conditional,
    date1904,
    ...(comments.size > 0 ? { comments } : {}),
    ...(validations.size > 0 ? { validations } : {}),
    ...(autoFilters.length > 0 ? { autoFilters } : {}),
    ...(hiddenZerosShown(document) ? { hiddenZeros: true } : {}),
    ...(headersShown(document) ? {} : { showHeaders: false }),
    ...(sheetRightToLeft(document) ? { rightToLeft: true } : {}),
    ...(activeCellOf(document) ? { activeCell: activeCellOf(document)! } : {}),
    ...(scrollCellOf(document) ? { scrollCell: scrollCellOf(document)! } : {}),
    ...(rowStyles.size > 0 ? { rowStyles } : {}),
    ...(columnStyles.size > 0 ? { columnStyles } : {}),
  }
}

/** Collect every filter range the sheet carries, without duplicates. */
function collectFilters(
  sheetFilter: MergeRange | null,
  tables: SheetTable[],
  rows: number,
  columns: number,
): MergeRange[] {
  const ranges: MergeRange[] = []
  const add = (range: MergeRange | null) => {
    const clamped = range ? clampRange(range, rows, columns) : null
    if (clamped && !ranges.some((existing) => sameRange(existing, clamped))) ranges.push(clamped)
  }
  add(sheetFilter)
  for (const table of tables) {
    add(table.autoFilter ?? null)
  }
  return ranges
}

/** The frozen counts a sheet view declares, clamped so one row and one column still scroll. */
function readFrozen(
  document: Document,
  rows: number,
  columns: number,
): { rows: number; columns: number } {
  const pane = descendants(document, 'pane')[0]
  const state = pane?.getAttribute('state')
  if (!pane || (state !== 'frozen' && state !== 'frozenSplit')) return { rows: 0, columns: 0 }

  let frozenRows = Math.max(0, Math.floor(Number(pane.getAttribute('ySplit') ?? 0)))
  let frozenColumns = Math.max(0, Math.floor(Number(pane.getAttribute('xSplit') ?? 0)))

  if (frozenRows === 0 && frozenColumns === 0) {
    const corner = cornerOf(pane.getAttribute('topLeftCell') ?? undefined)
    if (corner) {
      frozenRows = corner.row - 1
      frozenColumns = corner.column - 1
    }
  }

  return {
    rows: Math.min(frozenRows, Math.max(0, rows - 1)),
    columns: Math.min(frozenColumns, Math.max(0, columns - 1)),
  }
}

/** `A1:C2` into corners. A single cell changes nothing, so it is dropped. */
function readMerges(document: Document, rows: number, columns: number): MergeRange[] {
  const merges: MergeRange[] = []

  for (const node of descendants(document, 'mergeCell')) {
    const ref = node.getAttribute('ref')
    if (!ref) continue

    const [from, to] = ref.split(':')
    const start = cornerOf(from)
    const end = cornerOf(to ?? from)
    if (!start || !end) continue

    const merge = {
      r1: Math.min(start.row, end.row),
      c1: Math.min(start.column, end.column),
      r2: Math.min(Math.max(start.row, end.row), rows),
      c2: Math.min(Math.max(start.column, end.column), columns),
    }

    if (merge.r1 > merge.r2 || merge.c1 > merge.c2) continue
    if ((merge.r2 - merge.r1 + 1) * (merge.c2 - merge.c1 + 1) > LIMITS.cellsPerSheet) {
      overLimit('cell', LIMITS.cellsPerSheet)
    }
    if (merge.r1 === merge.r2 && merge.c1 === merge.c2) continue
    merges.push(merge)
  }

  return merges
}

function cornerOf(reference: string | undefined): { row: number; column: number } | null {
  if (!reference) return null
  const match = /^([A-Z]+)(\d+)$/.exec(reference.trim().toUpperCase())
  if (!match) return null
  return { row: Number(match[2]), column: columnOf(match[1]) }
}

function growRow(
  rowHeights: Map<number, number>,
  row: number,
  text: string,
  columnPx: number,
  style: ResolvedStyle,
  measureText: (text: string, sizePx: number, bold: boolean, family?: string | null) => number,
  defaultHeight: number,
  otherRowsHeight = 0,
): void {
  const border = (style.border.left?.width ?? 0) + (style.border.right?.width ?? 1)
  const available = Math.max(20, columnPx - 8 - border)
  const sizePx = style.size * (4 / 3)
  const width = (line: string) => measureText(line, sizePx, style.bold, style.family)
  // Each break in the value is a line of its own, then words wrap at spaces and
  // a word wider than the cell breaks inside itself, as the grid draws it.
  const paragraphs = text.split('\n')
  const lines = Math.min(
    100,
    style.wrap
      ? paragraphs.reduce((total, paragraph) => total + wrappedLines(paragraph, available, width), 0)
      : paragraphs.length,
  )
  const lineHeight = lineHeightFor(style.size)
  const needed = lines * lineHeight + 4 - otherRowsHeight
  const current = Math.max(rowHeights.get(row) ?? 0, defaultHeight)

  if (needed > current) rowHeights.set(row, needed)
}

/** Lines an unbroken paragraph takes when wrapped at spaces inside `available` pixels. */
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
    // A hyphen inside a word wider than the cell can leave a line of its own.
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

/** Spreading a map with a hundred thousand keys overflows the argument list. */
function maxOf(keys: Iterable<number>, ...values: number[]): number {
  let highest = 0
  for (const key of keys) if (key > highest) highest = key
  for (const value of values) if (value > highest) highest = value
  return highest
}

function widths(sized: Map<number, number>, count: number, fallback: number): number[] {
  const out = new Array<number>(count + 1).fill(fallback)
  for (const [index, value] of sized) if (index <= count) out[index] = value
  return out
}

function heights(sized: Map<number, number>, count: number, fallback: number): number[] {
  const out = new Array<number>(count + 1).fill(fallback)
  for (const [index, value] of sized) if (index <= count) out[index] = value
  return out
}

/** The zoom the sheet's view saves, as a multiplier; a file that does not say is 1. */
function zoomOf(document: Document): number {
  const view = descendants(document, 'sheetView')[0]
  const value = Number(view?.getAttribute('zoomScale') ?? 100)
  if (!Number.isFinite(value) || value <= 0) return 1
  return Math.min(4, Math.max(0.1, value / 100))
}

/** Whether the sheet's view shows the grid ruling; a file that does not say shows it. */
function gridlinesShown(document: Document): boolean {
  const view = descendants(document, 'sheetView')[0]
  if (!view) return true
  const value = view.getAttribute('showGridLines')
  return value !== '0' && value !== 'false'
}

/** Whether the sheet's protection is on: the sheet element's `sheet` flag. */
function sheetProtected(document: Document): boolean {
  const node = descendants(document, 'sheetProtection')[0]
  const value = node?.getAttribute('sheet')
  return value === '1' || value === 'true'
}

/** The colour the file paints a sheet's tab, or null when it paints none. */
function tabColour(document: Document, theme: ThemeScheme): string | null {
  const properties = descendants(document, 'sheetPr')[0]
  const tab = properties ? descendants(properties, 'tabColor')[0] : undefined
  if (!tab) return null

  const attribute = (name: string) => tab.getAttribute(name) ?? undefined
  return resolveColor(
    {
      rgb: attribute('rgb'),
      theme: attribute('theme'),
      indexed: attribute('indexed'),
      tint: attribute('tint'),
    },
    theme,
  )
}

function viewOf(document: Document): Element | undefined {
  return descendants(document, 'sheetView')[0]
}

function hiddenZerosShown(document: Document): boolean {
  const view = viewOf(document)
  const value = view?.getAttribute('showZeros')
  return value === '0' || value === 'false'
}

function headersShown(document: Document): boolean {
  const view = viewOf(document)
  const value = view?.getAttribute('showRowColHeaders')
  return value !== '0' && value !== 'false'
}

function sheetRightToLeft(document: Document): boolean {
  const view = viewOf(document)
  const value = view?.getAttribute('rightToLeft')
  return value === '1' || value === 'true'
}

function activeCellOf(document: Document): { row: number; column: number } | null {
  const view = viewOf(document)
  if (!view) return null
  const selection = descendants(view as unknown as Document, 'selection')[0]
  const corner = cornerOf(selection?.getAttribute('activeCell') ?? undefined)
  return corner ? { row: corner.row, column: corner.column } : null
}

function scrollCellOf(document: Document): { row: number; column: number } | null {
  const view = viewOf(document)
  if (!view) return null
  const pane = [...view.children].find((child) => child.localName === 'pane')
  const corner = cornerOf(view.getAttribute('topLeftCell') ?? pane?.getAttribute('topLeftCell') ?? undefined)
  return corner ? { row: corner.row, column: corner.column } : null
}

function sheetFormat(
  document: Document,
  font: FontSpec | null,
): { columnPx: number; rowPx: number } {
  const node = descendants(document, 'sheetFormatPr')[0]
  const column = Number(node?.getAttribute('defaultColWidth'))
  const base = Number(node?.getAttribute('baseColWidth'))
  const row = Number(node?.getAttribute('defaultRowHeight'))
  // A sheet that states no default width uses a spreadsheet's standard one, which is
  // 8.43 characters of the default font: sixty-four pixels for eleven point Calibri.
  // The ninety-six here used to be the fallback and drew every unsized column half as
  // wide again, which stretched every picture that spanned two of them.
  const chars =
    Number.isFinite(column) && column > 0
      ? column
      : Number.isFinite(base) && base > 0
        ? base
        : 8.43

  return {
    columnPx: columnWidthPixels(chars, font),
    rowPx: Number.isFinite(row) && row > 0 ? Math.round(row * (4 / 3)) : DEFAULT_ROW_PX,
  }
}

type Assembled = { cell: Cell; wrapped: boolean }

type Assemble = (
  type: Cell['type'],
  value: Cell['value'],
  raw: string,
  runs?: TextRun[],
) => Assembled

function assembleCell(
  styleIndex: number,
  style: ResolvedStyle,
  date1904: boolean,
  fromFormula: boolean,
): Assemble {
  return (type, value, raw, runs?: TextRun[]) => {
    const formatted = formatCell(value, style.numFmt, { date1904 })
    return {
      cell: {
        type,
        value,
        display: formatted?.display ?? raw,
        ...(formatted?.color ? { formatColor: formatted.color } : {}),
        ...(formatted?.accounting ? { accounting: formatted.accounting } : {}),
        style: styleIndex,
        formula: fromFormula,
        ...(runs && runs.length > 1 ? { runs } : {}),
      },
      wrapped: style.wrap,
    }
  }
}

function decodeCellValue(
  kind: string | null,
  inline: (() => Shared) | null,
  raw: string | null,
  strings: Shared[],
  date1904: boolean,
  assemble: Assemble,
): Assembled | null {
  if (kind === 'inlineStr') {
    if (!inline) return null
    const shared = inline()
    return shared.text ? assemble('text', shared.text, shared.text, shared.runs ?? undefined) : null
  }
  if (raw === null) return null
  if (raw === '') {
    return kind === 'str' ? assemble('text', '', '') : null
  }

  if (kind === 's') {
    const shared = strings[Number(raw)]
    if (shared === undefined) notAWorkbook('a cell points at a string the workbook does not hold')
    return assemble('text', shared.text, shared.text, shared.runs ?? undefined)
  }
  if (kind === 'str') {
    const text = decodeEscapedText(raw)
    return assemble('text', text, text)
  }
  if (kind === 'd') {
    const serial = isoDateSerial(raw, date1904)
    if (serial !== null) return assemble('number', serial, raw)
    return assemble('text', raw, raw)
  }
  if (kind === 'b') {
    const value = raw === '1' || raw.toLowerCase() === 'true'
    return assemble('boolean', value, value ? 'TRUE' : 'FALSE')
  }
  if (kind === 'e') return assemble('error', raw, raw)

  const value = Number(raw)
  if (Number.isNaN(value)) return assemble('text', raw, raw)
  return assemble('number', value, raw)
}

/** ISO 8601 date text in a `t="d"` cell, as a workbook date serial. */
function isoDateSerial(raw: string, date1904: boolean): number | null {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?(Z|([+-])(\d{2}):(\d{2}))?$/.exec(
      raw.trim(),
    )
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hours = Number(match[4] ?? 0)
  const minutes = Number(match[5] ?? 0)
  const seconds = Number(match[6] ?? 0)
  if (hours > 23 || minutes > 59 || seconds >= 60) return null

  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  date.setUTCHours(hours, minutes, 0, 0)
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  let timestamp = date.getTime() + seconds * 1000
  if (match[8]) {
    const offset = (Number(match[9]) * 60 + Number(match[10])) * 60_000
    timestamp += match[8] === '+' ? -offset : offset
  }

  const dayMs = 86_400_000
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  let serial = (timestamp - epoch) / dayMs
  if (!date1904 && timestamp < Date.UTC(1900, 2, 1)) serial -= 1
  return serial
}

function decodeCell(
  cell: ScannedCell,
  strings: Shared[],
  styles: Styles,
  date1904: boolean,
  theme: ThemeScheme,
  signal: AbortSignal | undefined,
): Assembled | null | Promise<Assembled | null> {
  const styleIndex = styles.forCell(Number(cell.style ?? 0))
  const style = styles.list[styleIndex] ?? DEFAULT_STYLE
  const assemble = assembleCell(styleIndex, style, date1904, cell.formula)
  if (cell.type === 'inlineStr') {
    const inline = cell.inline
    if (inline === null) return null
    if (inline.length <= COOPERATIVE_TEXT_CHUNK) {
      return decodeCellValue(
        cell.type,
        () => richTextFromXml(inline, theme),
        cell.hasValue ? cell.value : null,
        strings,
        date1904,
        assemble,
      )
    }
    return richTextFromXmlAsync(inline, theme, signal).then((shared) =>
      shared.text ? assemble('text', shared.text, shared.text, shared.runs ?? undefined) : null,
    )
  }
  const raw = cell.hasValue ? cell.value : null
  if (cell.type === 'str' && raw !== null && raw.length > COOPERATIVE_TEXT_CHUNK) {
    return decodeEscapedTextAsync(raw, signal).then((text) => assemble('text', text, text))
  }
  return decodeCellValue(cell.type, null, raw, strings, date1904, assemble)
}

function decodeDomCell(
  node: Element,
  strings: Shared[],
  styles: Styles,
  date1904: boolean,
  theme: ThemeScheme,
): Assembled | null {
  const kind = node.getAttribute('t')
  const styleIndex = styles.forCell(Number(node.getAttribute('s') ?? 0))
  const style = styles.list[styleIndex] ?? DEFAULT_STYLE
  const inlineNode = kind === 'inlineStr' ? child(node, 'is') : null
  return decodeCellValue(
    kind,
    inlineNode ? () => richText(inlineNode, theme) : null,
    childText(node, 'v'),
    strings,
    date1904,
    assembleCell(styleIndex, style, date1904, child(node, 'f') !== null),
  )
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

async function readRelationships(zip: Zip): Promise<Map<string, string>> {
  const relationships = new Map<string, string>()
  if (!zip.entries.has('xl/_rels/workbook.xml.rels')) return relationships

  const document = parseXml(await readPart(zip, 'xl/_rels/workbook.xml.rels'))
  for (const node of descendants(document, 'Relationship')) {
    const id = node.getAttribute('Id')
    const target = node.getAttribute('Target')
    if (!id || !target) continue
    relationships.set(id, resolvePart(target))
  }
  return relationships
}

function resolvePart(target: string): string {
  const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`
  const parts: string[] = []
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      if (parts.length === 0) notAWorkbook('a sheet points outside the workbook')
      parts.pop()
      continue
    }
    parts.push(segment)
  }
  if (parts.length === 0) notAWorkbook('a sheet points outside the workbook')
  return parts.join('/')
}

async function readPart(zip: Zip, name: string): Promise<string> {
  return new TextDecoder().decode(await zip.read(name))
}

/** A part whose absence is not a failure, such as the theme or the styles. */
async function optionalXml(zip: Zip, name: string): Promise<Document | null> {
  if (!zip.entries.has(name)) return null
  try {
    return parseXml(await readPart(zip, name))
  } catch {
    return null
  }
}

function parseXml(text: string): Document {
  return parseXmlDocument(text, () => {
    notAWorkbook('one of its parts is not valid XML')
  })
}

function propertyOf(document: Document, name: string): string | null {
  const node = descendants(document, 'workbookPr')[0]
  return node?.getAttribute(name) ?? null
}

function isOn(value: string | null | undefined): boolean {
  return value === '1' || value === 'true'
}

function descendants(node: Document | Element, name: string): Element[] {
  return [...node.getElementsByTagName('*')].filter((child) => child.localName === name)
}

function child(node: Element, name: string): Element | null {
  for (const candidate of node.children) if (candidate.localName === name) return candidate
  return null
}

function childText(node: Element, name: string): string | null {
  const found = child(node, name)
  return found ? (found.textContent ?? '') : null
}

/** A1 or AA1 reference to a column; a non-A1 reference is ignored as absent. */
function cellColumn(reference: string | null): number | null {
  if (!reference) return null
  const match = /^([A-Za-z]+)\d+$/.exec(reference.trim())
  return match ? columnOf(match[1].toUpperCase()) : null
}

/** A1 becomes 1, AA1 becomes 27. */
function columnOf(reference: string): number {
  let column = 0
  for (const character of reference) {
    const code = character.charCodeAt(0)
    if (code < 65 || code > 90) break
    column = column * 26 + (code - 64)
  }
  return column || 1
}

export { NO_STYLES }

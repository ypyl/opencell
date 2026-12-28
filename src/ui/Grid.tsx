import { useVirtualizer } from '@tanstack/react-virtual'
import { AreaChart, BarChart, CompositeChart, DonutChart, LineChart, PieChart, RadarChart, ScatterChart } from '@mantine/charts'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DEFAULT_STYLE, fontStack, lineHeightFor, type HorizontalAlign, type ResolvedStyle, type VerticalAlign } from '../model/style'
import { cellKey, sameRange, type Cell, type FilterTarget, type InternalLink, type MergeRange, type Sheet, type SheetChart, type SheetImage, type ShapePathCommand, type SheetShape, type TextRun } from '../model/types'
import { conditionalStyle, type ConditionalRule } from '../model/conditional'
import { formatCell } from '../number/format'
import { columnName } from './column-name'
import type { HighlightRange } from './highlights'
import { patternSvgUrl, patternTile } from './pattern-render'
import { PatternTile } from './PatternTile'

const HEADER_WIDTH = 56
const HEADER_HEIGHT = 24

const DEFAULT_COLUMN = 96
const DEFAULT_ROW = 24

/** Used when the element measures as zero, which a hidden tab and a test DOM both do. */
const FALLBACK_WIDTH = 1200
const FALLBACK_HEIGHT = 800

// A workbook is paper: every colour in the file was chosen against white, so the sheet
// draws on white and the application's chrome stays dark around it.
const PAPER = '#ffffff'
const PAPER_BAND = '#f4f4f4'
const PAPER_INK = '#4a4a4a'
const GRID_LINE = '1px solid #d6d6d6'
/** Keeps the layout of a gridline without drawing one, for a sheet that hides them. */
const NO_LINE = '1px solid transparent'
const SPILL_LIMIT = 100
const TEXT: CSSProperties = {
  display: 'block',
  width: '100%',
  overflow: 'hidden',
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
}

/** Wrapped text stays inside the cell's height; lower lines clip instead of the first line. */
const WRAP_TEXT: CSSProperties = { ...TEXT, maxHeight: '100%' }

const LINK_BASE: CSSProperties = {
  display: 'block',
  width: '100%',
  overflow: 'hidden',
  color: 'inherit',
  textDecoration: 'underline',
}

/** One line, cut at the cell edge. A value without a break and without wrapping. */
const NOWRAP_TEXT: CSSProperties = { ...TEXT, whiteSpace: 'nowrap' }

/** Stored line breaks without wrapping, cut at the cell edge when it cannot spill. */
const PRE_TEXT: CSSProperties = { ...TEXT, whiteSpace: 'pre' }

/** A link follows the cell's wrapping: one line when off, wrapped when on. */
const LINK: CSSProperties = { ...LINK_BASE, whiteSpace: 'nowrap' }
const LINK_WRAP: CSSProperties = { ...LINK_BASE, ...WRAP_TEXT }

/** A spilling cell sizes its text to the content and lets it out of the box. */
const SPILL_TEXT: CSSProperties = {
  ...TEXT,
  width: 'max-content',
  maxWidth: 'none',
  overflow: 'visible',
  whiteSpace: 'nowrap',
}
const MULTILINE_SPILL_TEXT: CSSProperties = { ...SPILL_TEXT, whiteSpace: 'pre' }

/**
 * A turned label needs its own box: a vertical turn lays out through writing mode so
 * the label has its natural thickness and full length, while other angles rotate a
 * content-sized span that must not shrink to the column width and be clipped.
 */
function turnedTextStyle(turn: number): CSSProperties {
  if (turn === 255) {
    return {
      writingMode: 'vertical-rl',
      textOrientation: 'upright',
      width: 'max-content',
      margin: '0 auto',
      flexShrink: 0,
    }
  }
  if (Math.abs(turn) === 90) {
    return {
      writingMode: turn > 0 ? 'sideways-lr' : 'vertical-rl',
      width: 'max-content',
      margin: '0 auto',
      flexShrink: 0,
    }
  }
  return {
    transform: `rotate(${-turn}deg)`,
    width: 'max-content',
    margin: '0 auto',
    flexShrink: 0,
  }
}

type Props = {
  sheet: Sheet
  styles: ResolvedStyle[]
  /** The selection, when the application owns it so another component can read it. */
  selected?: { row: number; column: number }
  onSelect?: (cell: { row: number; column: number }) => void
  /** Follow an internal link that names a cell in this workbook. */
  onInternalLink?: (target: InternalLink) => void
  /** Open the auto-filter menu for a header column inside a filter range. */
  onFilterColumn?: (target: FilterTarget) => void
  /** The open auto-filter target, if any. */
  filterColumn?: FilterTarget | null
  /** A zoom the reader chose, over the zoom the sheet's file saves. */
  zoom?: number
  /** Highlight rectangles for this sheet, in sheet coordinates. */
  highlights?: HighlightRange[]
  /** Cells on this sheet that match the active search, keyed `row:column`. */
  searchMatches?: ReadonlySet<string>
  /** The current search match on this sheet, keyed `row:column`, or null. */
  currentSearchMatch?: string | null
  /** A one-shot request to select and reveal a range's top-left corner. */
  focus?: { key: string; row: number; column: number } | null
  onFocused?: (key: string) => void
  /**
   * A size to assume instead of measuring. A test uses it, because a layout-free
   * DOM reports every element as zero by zero.
   */
  assumedViewport?: { width: number; height: number }
}

type Item = { number: number; offset: number; size: number }

/** What a table contributes to a cell that carries no fill of its own. */
type TableFill = {
  fill: string | null
  color: string | null
  bold: boolean | null
  align: HorizontalAlign | null
  valign: VerticalAlign | null
  border?: ResolvedStyle['border'] | null
}

/**
 * The fill a table gives a cell: its header row, then every other data row when the
 * table asks for stripes. A band is a function of the row, so frozen and hidden rows
 * do not shift it.
 */
function tableFill(tables: Sheet['tables'], row: number, column: number): TableFill | undefined {
  for (const table of tables) {
    if (row < table.fromRow || row > table.toRow) continue
    if (column < table.fromColumn || column > table.toColumn) continue

    const totalRowCount = table.totalRowCount ?? 0
    const totalStart = totalRowCount > 0 ? table.toRow - totalRowCount + 1 : Infinity
    const inTotal = row >= totalStart
    const headerRowCount = table.headerRowCount ?? 1
    const isHeader = headerRowCount > 0 && row < table.fromRow + headerRowCount
    const border: ResolvedStyle['border'] = {}
    const outer = table.tableBorder ?? {}
    if (row === table.fromRow && outer.top) border.top = outer.top
    if (row === table.toRow && outer.bottom) border.bottom = outer.bottom
    if (column === table.fromColumn && outer.left) border.left = outer.left
    if (column === table.toColumn && outer.right) border.right = outer.right
    if (column < table.toColumn && table.verticalBorder) border.right = table.verticalBorder
    if (row > table.fromRow && row < table.toRow && !inTotal && row < (totalRowCount > 0 ? totalStart : table.toRow) && table.horizontalBorder) {
      border.bottom = table.horizontalBorder
    }
    if (isHeader && table.headerBorder) {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        if (table.headerBorder[side]) border[side] = table.headerBorder[side]
      }
    }
    if (inTotal && table.totalBorder) {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        if (table.totalBorder[side]) border[side] = table.totalBorder[side]
      }
    }
    const tableBorder = Object.keys(border).length > 0 ? border : null
    const firstColumn = table.firstColumn === true && column === table.fromColumn
    const lastColumn = table.lastColumn === true && column === table.toColumn

    if (isHeader) {
      return {
        fill: table.headerFill ?? table.dataFill ?? null,
        color: table.headerColor,
        bold: table.headerBold ? true : null,
        align: table.headerAlign,
        valign: table.headerValign,
        border: tableBorder,
      }
    }
    if (inTotal) {
      return {
        fill: table.totalFill ?? table.dataFill ?? null,
        color: table.totalColor ?? null,
        bold: table.totalBold ?? null,
        align: table.dataAlign,
        valign: table.dataValign,
        border: tableBorder,
      }
    }
    let fill = table.dataFill ?? null
    if (table.banded) {
      const band = (row - table.fromRow) % 2 === 1 ? table.bandFill : table.bandAltFill
      if (band !== null) fill = band
    } else if (table.columnStripes) {
      const colBand = (column - table.fromColumn) % 2 === 1 ? table.bandFill : table.bandAltFill
      if (colBand !== null) fill = colBand
    }
    const bold = firstColumn ? (table.firstColumnBold ?? true) : lastColumn ? (table.lastColumnBold ?? true) : (table.dataBold ?? null)
    const color = firstColumn ? (table.firstColumnColor ?? table.dataColor ?? null) : lastColumn ? (table.lastColumnColor ?? table.dataColor ?? null) : (table.dataColor ?? null)
    return {
      fill,
      color,
      bold,
      align: table.dataAlign,
      valign: table.dataValign,
      border: tableBorder,
    }
  }
  return undefined
}

/**
 * Four panes over one scroll offset: a fixed corner, a top band, a left band and
 * one scrolling body. A pinned band cannot live inside the scrolling box, because
 * sticky needs normal flow and every cell is absolutely positioned.
 */
export function Grid({
  sheet,
  styles,
  selected: controlled,
  onSelect,
  onInternalLink,
  onFilterColumn,
  filterColumn,
  zoom: zoomOverride,
  highlights,
  searchMatches,
  currentSearchMatch,
  focus,
  onFocused,
  assumedViewport,
}: Props) {
  const HEADER_WIDTH = sheet.showHeaders === false ? 0 : 56
  const HEADER_HEIGHT = sheet.showHeaders === false ? 0 : 24
  const rtl = sheet.rightToLeft === true
  const initialSelection = sheet.activeCell && sheet.activeCell.row <= sheet.rowCount && sheet.activeCell.column <= sheet.columnCount ? sheet.activeCell : { row: 1, column: 1 }
  const [ownSelection, setOwnSelection] = useState(initialSelection)
  const selection = controlled ?? ownSelection
  const select = (cell: { row: number; column: number }) => {
    if (!controlled) setOwnSelection(cell)
    onSelect?.(cell)
  }
  const scrollRef = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState({ top: 0, left: 0 })

  const hiddenRows = useMemo(() => new Set(sheet.hiddenRows), [sheet])
  const hiddenColumns = useMemo(() => new Set(sheet.hiddenColumns), [sheet])
  // A sheet draws at the zoom its file saves. Every length in the grid comes from the
  // two tables below, so scaling them scales cells, text, pictures, charts and shapes.
  const zoom = zoomOverride ?? sheet.zoom ?? 1

  // A hidden row or column is drawn at no size, so the offsets collapse and every
  // later cell lands where the file puts it without an index mapping.
  const widths = useMemo(() => {
    const out: number[] = []
    for (let column = 1; column <= sheet.columnCount; column += 1) {
      out[column] = hiddenColumns.has(column) ? 0 : (sheet.columnWidths[column] ?? DEFAULT_COLUMN) * zoom
    }
    return out
  }, [sheet, hiddenColumns, zoom])

  const heights = useMemo(() => {
    const out: number[] = []
    for (let row = 1; row <= sheet.rowCount; row += 1) {
      out[row] = hiddenRows.has(row) ? 0 : (sheet.rowHeights[row] ?? DEFAULT_ROW) * zoom
    }
    return out
  }, [sheet, hiddenRows, zoom])

  const columnX = useMemo(() => offsets(widths), [widths])
  const rowY = useMemo(() => offsets(heights), [heights])

  const rowMerges = new Map<number, MergeRange[]>()
  const coveredAt = (row: number, column: number): boolean => {
    let spans = rowMerges.get(row)
    if (!spans) {
      spans = sheet.merges.filter((merge) => row >= merge.r1 && row <= merge.r2)
      rowMerges.set(row, spans)
    }
    return spans.some((merge) => column >= merge.c1 && column <= merge.c2)
  }

  const frozenRows = Math.min(sheet.frozen.rows, Math.max(0, sheet.rowCount - 1))
  const frozenColumns = Math.min(sheet.frozen.columns, Math.max(0, sheet.columnCount - 1))

  const frozenWidth = columnX[frozenColumns + 1]
  const frozenHeight = rowY[frozenRows + 1]
  const bodyX = frozenWidth
  const bodyY = frozenHeight
  const bodyWidth = columnX[sheet.columnCount + 1] - bodyX
  const bodyHeight = rowY[sheet.rowCount + 1] - bodyY

  useEffect(() => {
    const target = sheet.scrollCell
    const element = scrollRef.current
    if (!target || !element) return
    const row = Math.min(Math.max(1, target.row), sheet.rowCount)
    const column = Math.min(Math.max(1, target.column), sheet.columnCount)
    const top = Math.max(0, (rowY[row] ?? 0) - bodyY)
    const logical = Math.max(0, (columnX[column] ?? 0) - bodyX)
    const left = rtl ? Math.max(0, bodyWidth - logical - widths[column]) : logical
    element.scrollTop = top
    element.scrollLeft = left
    setOffset({ top, left })
  }, [sheet])

  const observeElementRect = useCallback(
    (_instance: unknown, callback: (rect: { width: number; height: number }) => void) => {
      if (assumedViewport) {
        callback(assumedViewport)
        return () => {}
      }

      const element = scrollRef.current
      const measure = () => {
        const rect = element?.getBoundingClientRect()
        callback({
          width: rect && rect.width > 0 ? rect.width : FALLBACK_WIDTH,
          height: rect && rect.height > 0 ? rect.height : FALLBACK_HEIGHT,
        })
      }

      measure()
      if (!element || typeof ResizeObserver === 'undefined') return () => {}

      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    },
    [assumedViewport],
  )

  const rows = useVirtualizer({
    count: sheet.rowCount - frozenRows,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => heights[frozenRows + index + 1] ?? 0,
    overscan: 4,
    indexAttribute: 'data-row-index',
    observeElementRect,
  })

  const columns = useVirtualizer({
    horizontal: true,
    count: sheet.columnCount - frozenColumns,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => widths[frozenColumns + index + 1] ?? 0,
    overscan: 2,
    indexAttribute: 'data-col-index',
    observeElementRect,
  })

  const bodyRows: Item[] = rows
    .getVirtualItems()
    .map((item) => {
      const number = frozenRows + item.index + 1
      return { number, offset: rowY[number] - bodyY, size: heights[number] ?? 0 }
    })
    .filter((item) => item.size > 0)

  const bodyColumns: Item[] = columns
    .getVirtualItems()
    .map((item) => {
      const number = frozenColumns + item.index + 1
      const size = widths[number] ?? 0
      const logical = columnX[number] - bodyX
      return { number, offset: rtl ? bodyWidth - logical - size : logical, size }
    })
    .filter((item) => item.size > 0)

  const frozenRowsList: Item[] = range(1, frozenRows).map((number) => ({
    number,
    offset: rowY[number],
    size: rowY[number + 1] - rowY[number],
  }))

  const frozenColumnsList: Item[] = range(1, frozenColumns).map((number) => ({
    number,
    offset: rtl ? frozenWidth - columnX[number + 1] : columnX[number],
    size: columnX[number + 1] - columnX[number],
  }))

  const highlightedAt = (row: number, column: number): boolean =>
    highlights?.some(
      (range) => row >= range.r1 && row <= range.r2 && column >= range.c1 && column <= range.c2,
    ) ?? false

  const mergeHighlighted = (merge: MergeRange): boolean =>
    highlights?.some(
      (range) =>
        range.r1 <= merge.r2 && range.r2 >= merge.r1 && range.c1 <= merge.c2 && range.c2 >= merge.c1,
    ) ?? false

  const screenX = (column: number) => {
    if (!rtl) return HEADER_WIDTH + columnX[column] - (column > frozenColumns ? offset.left : 0)
    if (column <= frozenColumns) return HEADER_WIDTH + bodyWidth + frozenWidth - (columnX[column] - 0) - widths[column]
    return HEADER_WIDTH + (bodyWidth - (columnX[column] - bodyX) - widths[column]) - offset.left
  }
  const screenY = (row: number) =>
    HEADER_HEIGHT + rowY[row] - (row > frozenRows ? offset.top : 0)

  const reveal = (row: number, column: number) => {
    const element = scrollRef.current
    if (!element) return

    const height = assumedViewport?.height ?? element.clientHeight
    const width = assumedViewport?.width ?? element.clientWidth

    if (row > frozenRows && height > 0) {
      const top = rowY[row] - bodyY
      const size = heights[row]
      if (top < element.scrollTop) element.scrollTop = top
      else if (top + size > element.scrollTop + height) element.scrollTop = top + size - height
    }

    if (column > frozenColumns && width > 0) {
      const left = columnX[column] - bodyX
      const size = widths[column]
      if (left < element.scrollLeft) element.scrollLeft = left
      else if (left + size > element.scrollLeft + width) element.scrollLeft = left + size - width
    }

    setOffset({ top: element.scrollTop, left: element.scrollLeft })
  }

  const move = (rowStep: number, columnStep: number) => {
    const row = Math.min(Math.max(1, selection.row + rowStep), sheet.rowCount)
    const column = Math.min(Math.max(1, selection.column + columnStep), sheet.columnCount)
    select({ row, column })
    reveal(row, column)
  }

  const handledFocus = useRef<string | null>(null)
  useEffect(() => {
    if (!focus) {
      handledFocus.current = null
      return
    }
    if (handledFocus.current === focus.key) return
    handledFocus.current = focus.key
    select({ row: focus.row, column: focus.column })
    reveal(focus.row, focus.column)
    const element = scrollRef.current
    const top = element?.scrollTop
    const left = element?.scrollLeft
    queueMicrotask(() => {
      if (handledFocus.current !== focus.key) return
      const current = scrollRef.current
      if (!current) return
      if (current.scrollTop === top && current.scrollLeft === left) return
      reveal(focus.row, focus.column)
    })
    onFocused?.(focus.key)
  })

  const onKeyDown = (event: React.KeyboardEvent) => {
    const arrows: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }

    const step = arrows[event.key]
    if (step) {
      event.preventDefault()
      move(step[0], step[1])
    }
  }

  const mergeAnchors = useMemo(
    () => new Set(sheet.merges.map((merge) => cellKey(merge.r1, merge.c1))),
    [sheet],
  )

  const effectiveStyleIndex = (row: number, column: number, cell: Cell | undefined, painted?: number): number => {
    if (painted !== undefined) return painted
    if (cell && cell.style > 0) return cell.style
    return sheet.rowStyles?.get(row) ?? sheet.columnStyles?.get(column) ?? cell?.style ?? 0
  }

  const spillDirection = (row: number, column: number, cell: Cell | undefined): 'left' | 'right' | 'both' | null => {
    if (!cell || cell.type !== 'text') return null
    const style = styles[cell.style] ?? DEFAULT_STYLE
    if (style.wrap) return null
    if (mergeAnchors.has(cellKey(row, column))) return null
    const align = style.align
    const direction: 'left' | 'right' | 'both' =
      align === 'right' ? 'left' : align === 'center' || align === 'centerContinuous' ? 'both' : align === 'left' || align === null ? (rtl ? 'left' : 'right') : 'right'
    const free = (nextColumn: number): boolean => {
      if (nextColumn < 1 || nextColumn > sheet.columnCount) return false
      const key = cellKey(row, nextColumn)
      return !sheet.cells.has(key) && !mergeAnchors.has(key) && !coveredAt(row, nextColumn)
    }
    const checkRight = direction === 'right' || direction === 'both'
    const checkLeft = direction === 'left' || direction === 'both'
    const limit = SPILL_LIMIT
    if (checkRight) {
      for (let c = column + 1; c <= Math.min(sheet.columnCount, column + limit); c += 1) if (!free(c)) return null
    }
    if (checkLeft) {
      for (let c = column - 1; c >= Math.max(1, column - limit); c -= 1) if (!free(c)) return null
    }
    return direction
  }

  const displayOf = (cell: Cell | undefined, extra: ConditionalRule['style'] | null): string => {
    if (!cell) return ''
    if (sheet.hiddenZeros && cell.type === 'number' && cell.value === 0) return ''
    if (extra && typeof extra.numFmt === 'string' && extra.numFmt.length > 0) {
      const formatted = formatCell(cell.value, extra.numFmt, { date1904: sheet.date1904 === true })
      if (formatted) return formatted.display
    }
    return cell.display
  }

  const drawRows = (items: Item[], columnsToDraw: Item[], width: number): ReactNode =>
    items.map((row) => (
      <div
        key={row.number}
        style={{
          position: 'absolute',
          top: row.offset,
          left: 0,
          width,
          height: row.size,
        }}
      >
        {columnsToDraw.map((column) => {
          if (coveredAt(row.number, column.number)) return null
          const cell = sheet.cells.get(cellKey(row.number, column.number))
          const painted = cell ? undefined : sheet.painted.get(cellKey(row.number, column.number))
          const spillDir = spillDirection(row.number, column.number, cell)
          const spill = spillDir !== null
          const extra = conditionalStyle(cell, sheet.conditional, row.number, column.number, sheet.cells)
          const styleIndex = effectiveStyleIndex(row.number, column.number, cell, painted)
          const cellStyleDef = styles[styleIndex] ?? DEFAULT_STYLE
          const display = displayOf(cell, extra)
          const breaksLines = cellStyleDef.wrap || display.includes('\n')
          const turn = cellStyleDef.rotation
          const highlighted = highlightedAt(row.number, column.number)
          const cellId = cellKey(row.number, column.number)
          const accounting = cell?.accounting && display === cell.display ? cell.accounting : null
          const comment = sheet.comments?.get(cellId)
          const commentReplies = comment?.replies && comment.replies > 0 ? ` (${comment.replies} replies)` : ''
          const commentText = comment
            ? `${comment.author ? `${comment.author}:\n` : ''}${comment.text}${commentReplies}`
            : undefined
          const validation = sheet.validations?.get(cellId)
          const selectedCell = selection.row === row.number && selection.column === column.number
          const promptText = validation ? [validation.promptTitle, validation.prompt].filter(Boolean).join('\n') : ''
          const effective = effectiveCellStyle(styleIndex, styles, extra ?? undefined, tableFill(sheet.tables, row.number, column.number))
          const fillRepeat =
            effective.align === 'fill' && !cell?.runs && cell
              ? display.repeat(
                  Math.max(
                    1,
                    Math.ceil(
                      column.size /
                        Math.max(1, ((effective.size * 4) / 3) * zoom * Math.max(1, display.length) * 0.55),
                    ),
                  ),
                )
              : null
          const searchMatched = searchMatches?.has(cellId) ?? false
          const searchCurrent = currentSearchMatch === cellId
          const filterRange = sheet.autoFilters?.find(
            (range) =>
              row.number === range.r1 &&
              column.number >= range.c1 &&
              column.number <= range.c2,
          )
          const filterHeader = onFilterColumn && filterRange ? filterRange : null
          const filterActive =
            !!filterHeader &&
            !!filterColumn &&
            filterColumn.column === column.number &&
            sameRange(filterColumn.range, filterHeader)
          const contentText = fillRepeat ?? display
          return (
            <div
              key={column.number}
              data-testid="cell"
              data-row={row.number}
              data-column={column.number}
              data-spill={spill ? 'true' : undefined}
              data-spill-direction={spillDir ?? undefined}
              data-highlighted={highlighted ? 'true' : undefined}
              data-search-match={searchMatched ? 'true' : undefined}
              data-search-current={searchCurrent ? 'true' : undefined}
              onMouseDown={() => {
                select({ row: row.number, column: column.number })
              }}
              style={{
                position: 'absolute',
                top: 0,
                left: column.offset,
                width: column.size,
                height: row.size,
                ...cellStyle(
                  cell,
                  styles,
                  spill,
                  spillDir,
                  extra ?? undefined,
                  painted,
                  tableFill(sheet.tables, row.number, column.number),
                  sheet.gridlines ? GRID_LINE : NO_LINE,
                  zoom,
                  row.number,
                  column.number,
                  column.size,
                  rtl,
                  sheet.rowStyles?.get(row.number),
                  sheet.columnStyles?.get(column.number),
                ),
                ...(highlighted ? HIGHLIGHT_STYLE : {}),
                ...(searchMatched ? SEARCH_MATCH_STYLE : {}),
                ...(searchCurrent ? SEARCH_CURRENT_STYLE : {}),
              }}
            >
              {effective.border.diagonalUp || effective.border.diagonalDown ? (
                <span
                  data-testid="diagonal-border"
                  data-up={effective.border.diagonalUp ? 'true' : undefined}
                  data-down={effective.border.diagonalDown ? 'true' : undefined}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    backgroundImage: diagonalBackground(effective.border, zoom),
                  }}
                />
              ) : null}
              {extra?.bar ? (
                <>
                  <span
                    data-testid="data-bar"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: `${extra.bar.left ?? 0}%`,
                      top: 1,
                      bottom: 1,
                      width: `${extra.bar.width}%`,
                      background: extra.bar.gradient
                        ? `linear-gradient(${extra.bar.gradient === 'right' ? '270deg' : '90deg'}, ${extra.bar.color}, transparent)`
                        : extra.bar.color,
                      ...(extra.bar.borderColor
                        ? {
                            border: `1px solid ${extra.bar.borderColor}`,
                            boxSizing: 'border-box' as const,
                          }
                        : {}),
                      pointerEvents: 'none',
                      zIndex: 0,
                    }}
                  />
                  {extra.bar.axis ? (
                    <span
                      data-testid="data-bar-axis"
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: `${extra.bar.axis.left}%`,
                        top: 0,
                        bottom: 0,
                        width: 1,
                        background: extra.bar.axis.color,
                        pointerEvents: 'none',
                        zIndex: 0,
                      }}
                    />
                  ) : null}
                </>
              ) : null}
              {extra?.icon && extra.icon.glyph ? (
                <span
                  data-testid="conditional-icon"
                  aria-hidden="true"
                  data-icon-set={extra.icon.iconSet}
                  data-icon-band={String(extra.icon.band)}
                  style={{
                    ...CONTENT_LAYER,
                    flex: 'none',
                    marginRight: `${2 * zoom}px`,
                    color: extra.icon.color,
                    fontSize: `${Math.round(11 * zoom)}px`,
                    lineHeight: 1,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {extra.icon.glyph}
                </span>
              ) : null}
              {(extra?.bar && !extra.bar.showValue) || (extra?.icon && !extra.icon.showValue) ? null : cell?.link ? (
                <a
                  data-testid="link"
                  href={cell.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={(event) => event.stopPropagation()}
                  style={{ ...(breaksLines ? LINK_WRAP : LINK), ...CONTENT_LAYER }}
                >
                  {contentText}
                </a>
              ) : cell?.internalLink && onInternalLink ? (
                <a
                  data-testid="link"
                  href="#"
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    onInternalLink(cell.internalLink!)
                  }}
                  style={{ ...(breaksLines ? LINK_WRAP : LINK), ...CONTENT_LAYER }}
                >
                  {contentText}
                </a>
              ) : accounting ? (
                <span
                  data-testid="accounting"
                  style={{
                    ...TEXT,
                    ...CONTENT_LAYER,
                    display: 'flex',
                    width: '100%',
                    justifyContent: 'space-between',
                    whiteSpace: 'pre',
                    overflow: 'hidden',
                  }}
                >
                  <span>{accounting.left}</span>
                  <span>{accounting.right}</span>
                </span>
              ) : (
                <span
                  data-testid="cell-text"
                  style={{
                    ...(spill
                      ? breaksLines
                        ? MULTILINE_SPILL_TEXT
                        : SPILL_TEXT
                      : cellStyleDef.wrap
                        ? WRAP_TEXT
                        : breaksLines
                          ? PRE_TEXT
                          : NOWRAP_TEXT),
                    ...CONTENT_LAYER,
                    ...(fillRepeat ? { overflow: 'hidden', width: '100%' } : {}),
                    ...(effective.underlineStyle === 'singleAccounting' || effective.underlineStyle === 'doubleAccounting'
                      ? { textDecoration: 'none', width: '100%', borderBottom: `1px ${effective.underlineStyle === 'doubleAccounting' ? 'double' : 'solid'} ${effective.color}` }
                      : {}),
                    ...((effective.valign === 'justify' || effective.valign === 'distributed') && styleIndex >= 0
                      ? { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignSelf: 'stretch', height: '100%' }
                      : {}),
                    // CSS turns clockwise and the file counts the other way round.
                    ...(turn ? turnedTextStyle(turn) : {}),
                  }}
                >
                  {cell?.runs
                    ? cell.runs.map((run, index) => (
                        <span key={index} style={runStyle(run, zoom)}>
                          {run.text}
                        </span>
                      ))
                    : contentText}
                </span>
              )}
              {filterHeader ? (
                <button
                  type="button"
                  data-testid="filter-button"
                  data-filter-active={filterActive ? 'true' : undefined}
                  aria-label={`Filter column ${columnName(column.number)}`}
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    if (filterHeader) onFilterColumn?.({ range: filterHeader, column: column.number })
                  }}
                  style={{
                    position: 'absolute',
                    right: 1,
                    bottom: 1,
                    width: 14,
                    height: 14,
                    padding: 0,
                    border: '1px solid #b0b0b0',
                    borderRadius: 2,
                    background: '#ffffff',
                    color: '#333333',
                    fontSize: 8,
                    lineHeight: 1,
                    cursor: 'pointer',
                    zIndex: 3,
                  }}
                >
                  v
                </button>
              ) : null}
              {comment ? (
                <span
                  data-testid="comment-marker"
                  role="note"
                  tabIndex={0}
                  title={commentText}
                  aria-label={commentText}
                  onMouseDown={(event) => event.stopPropagation()}
                  onClick={(event) => event.stopPropagation()}
                  style={{
                    position: 'absolute',
                    top: 1,
                    right: 1,
                    width: 6,
                    height: 6,
                    background: '#d93025',
                    zIndex: 2,
                  }}
                />
              ) : null}
              {validation?.list && validation.showDropdown !== false ? (
                <span
                  data-testid="validation-list"
                  title={validation.list.join(', ')}
                  aria-label={validation.list.join(', ')}
                  style={{ position: 'absolute', right: 1, bottom: 1, fontSize: 8, zIndex: 2, color: '#555' }}
                >
                  &#9662;
                </span>
              ) : null}
              {selectedCell && promptText ? (
                <span
                  data-testid="validation-prompt"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: '100%',
                    background: '#fffbe6',
                    border: '1px solid #d4a72c',
                    padding: '2px 4px',
                    fontSize: 11,
                    whiteSpace: 'pre-wrap',
                    zIndex: 5,
                  }}
                >
                  {promptText}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    ))

  const drawMerges = (
    rowFrom: number,
    rowTo: number,
    columnFrom: number,
    columnTo: number,
    xBase: number,
    yBase: number,
  ): ReactNode =>
    sheet.merges
      .filter(
        (merge) =>
          merge.r1 >= rowFrom &&
          merge.r1 <= rowTo &&
          merge.c1 >= columnFrom &&
          merge.c1 <= columnTo,
      )
      .map((merge) => {
        const cellId = cellKey(merge.r1, merge.c1)
        const cell = sheet.cells.get(cellId)
        const painted = cell ? undefined : sheet.painted.get(cellId)
        const highlighted = mergeHighlighted(merge)
        const searchMatched = searchMatches?.has(cellId) ?? false
        const searchCurrent = currentSearchMatch === cellId
        return (
          <div
            key={`${merge.r1}:${merge.c1}`}
            data-testid="merge"
            data-highlighted={highlighted ? 'true' : undefined}
            data-search-match={searchMatched ? 'true' : undefined}
            data-search-current={searchCurrent ? 'true' : undefined}
            style={{
              position: 'absolute',
              top: rowY[merge.r1] - yBase,
              left: columnX[merge.c1] - xBase,
              width: columnX[merge.c2 + 1] - columnX[merge.c1],
              height: rowY[merge.r2 + 1] - rowY[merge.r1],
              ...cellStyle(cell, styles, false, null, undefined, painted, undefined, sheet.gridlines ? GRID_LINE : NO_LINE, zoom, merge.r1, merge.c1, columnX[merge.c2 + 1] - columnX[merge.c1], rtl, sheet.rowStyles?.get(merge.r1), sheet.columnStyles?.get(merge.c1)),
              ...(highlighted ? HIGHLIGHT_STYLE : {}),
              ...(searchMatched ? SEARCH_MATCH_STYLE : {}),
              ...(searchCurrent ? SEARCH_CURRENT_STYLE : {}),
            }}
          >
            <span style={TEXT}>
              {cell?.runs
                ? cell.runs.map((run, index) => (
                    <span key={index} style={runStyle(run, zoom)}>
                      {run.text}
                    </span>
                  ))
                : (cell?.display ?? '')}
            </span>
          </div>
        )
      })


  const drawings: Array<
    | { kind: 'image'; order: number; image: SheetImage }
    | { kind: 'shape'; order: number; shape: SheetShape }
  > = [
    ...sheet.images.flatMap((image, index) =>
      image.src
        ? [{ kind: 'image' as const, order: image.order ?? index, image }]
        : [],
    ),
    ...sheet.shapes.map((shape, index) => ({
      kind: 'shape' as const,
      order: shape.order ?? sheet.images.length + index,
      shape,
    })),
  ].sort((left, right) => left.order - right.order)
  const objectLeft = (x: number, objectWidth: number, fromColumn: number) => {
    const mirrored = rtl ? (columnX[sheet.columnCount + 1] ?? 0) - x * zoom - objectWidth * zoom : x * zoom
    return HEADER_WIDTH + mirrored - (fromColumn > frozenColumns ? offset.left : 0)
  }
  const objectTop = (y: number, fromRow: number) =>
    HEADER_HEIGHT + y * zoom - (fromRow > frozenRows ? offset.top : 0)
  return (
    <div style={{ position: 'relative', overflow: 'hidden', width: '100%', height: '100%' }}>
      <div
        ref={scrollRef}
        data-testid="viewport"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onScroll={(event) =>
          setOffset({ top: event.currentTarget.scrollTop, left: event.currentTarget.scrollLeft })
        }
        style={{
          position: 'absolute',
          top: HEADER_HEIGHT + frozenHeight,
          left: rtl ? HEADER_WIDTH : HEADER_WIDTH + frozenWidth,
          right: rtl ? frozenWidth : 0,
          bottom: 0,
          overflow: 'auto',
          background: PAPER,
        }}
      >
        <div style={{ position: 'relative', width: bodyWidth, height: bodyHeight }}>
          {drawRows(bodyRows, bodyColumns, bodyWidth)}
          {drawMerges(frozenRows + 1, Infinity, frozenColumns + 1, Infinity, bodyX, bodyY)}
        </div>
      </div>

      {frozenRows > 0 && frozenColumns > 0 ? (
        <div
          data-testid="frozen-pane"
          style={{
            position: 'absolute',
            top: HEADER_HEIGHT,
            ...(rtl ? { right: HEADER_WIDTH } : { left: HEADER_WIDTH }),
            width: frozenWidth,
            height: frozenHeight,
            overflow: 'hidden',
            background: PAPER,
          }}
        >
          {drawRows(frozenRowsList, frozenColumnsList, frozenWidth)}
          {drawMerges(1, frozenRows, 1, frozenColumns, 0, 0)}
        </div>
      ) : null}

      {frozenRows > 0 ? (
        <div
          data-testid="frozen-pane"
          style={{
            position: 'absolute',
            top: HEADER_HEIGHT,
            left: rtl ? HEADER_WIDTH : HEADER_WIDTH + frozenWidth,
            right: rtl ? frozenWidth : 0,
            height: frozenHeight,
            overflow: 'hidden',
            background: PAPER,
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: bodyWidth,
              height: frozenHeight,
              transform: `translateX(${-offset.left}px)`,
            }}
          >
            {drawRows(frozenRowsList, bodyColumns, bodyWidth)}
            {drawMerges(1, frozenRows, frozenColumns + 1, Infinity, bodyX, 0)}
          </div>
        </div>
      ) : null}

      {frozenColumns > 0 ? (
        <div
          data-testid="frozen-pane"
          style={{
            position: 'absolute',
            top: HEADER_HEIGHT + frozenHeight,
            ...(rtl ? { right: HEADER_WIDTH } : { left: HEADER_WIDTH }),
            width: frozenWidth,
            bottom: 0,
            overflow: 'hidden',
            background: PAPER,
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: frozenWidth,
              height: bodyHeight,
              transform: `translateY(${-offset.top}px)`,
            }}
          >
            {drawRows(bodyRows, frozenColumnsList, frozenWidth)}
            {drawMerges(frozenRows + 1, Infinity, 1, frozenColumns, 0, bodyY)}
          </div>
        </div>
      ) : null}

      {sheet.showHeaders !== false ? (
        <>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: HEADER_WIDTH,
          right: 0,
          height: HEADER_HEIGHT,
          overflow: 'hidden',
          background: PAPER_BAND,
          borderBottom: GRID_LINE,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: rtl ? 0 : frozenWidth,
            right: rtl ? frozenWidth : 0,
            bottom: 0,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: bodyWidth,
              height: '100%',
              transform: `translateX(${-offset.left}px)`,
            }}
          >
            {bodyColumns.map((column) => headerCell(column.number, column.offset, column.size))}
          </div>
        </div>
        {frozenColumns > 0 ? (
          <div
            style={{
              position: 'absolute',
              top: 0,
              ...(rtl ? { right: 0 } : { left: 0 }),
              width: frozenWidth,
              height: '100%',
              overflow: 'hidden',
            }}
          >
            {frozenColumnsList.map((column) =>
              headerCell(column.number, column.offset, column.size),
            )}
          </div>
        ) : null}
      </div>

      <div
        style={{
          position: 'absolute',
          top: HEADER_HEIGHT,
          left: 0,
          bottom: 0,
          width: HEADER_WIDTH,
          overflow: 'hidden',
          background: PAPER_BAND,
          borderRight: GRID_LINE,
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: frozenHeight,
            left: 0,
            right: 0,
            bottom: 0,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: bodyHeight,
              transform: `translateY(${-offset.top}px)`,
            }}
          >
            {bodyRows.map((row) => rowHeader(row.number, row.offset, row.size))}
          </div>
        </div>
        {frozenRows > 0 ? (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: frozenHeight,
              overflow: 'hidden',
            }}
          >
            {frozenRowsList.map((row) => rowHeader(row.number, row.offset, row.size))}
          </div>
        ) : null}
      </div>

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: HEADER_WIDTH,
          height: HEADER_HEIGHT,
          background: PAPER_BAND,
          borderRight: GRID_LINE,
          borderBottom: GRID_LINE,
        }}
      />

        </>
      ) : null}

      {sheet.charts.map((chart, index) => (
        <Chart
          key={`chart:${index}`}
          chart={{
            ...chart,
            x: chart.x * zoom,
            y: chart.y * zoom,
            width: chart.width * zoom,
            height: chart.height * zoom,
          }}
          left={objectLeft(chart.x, chart.width, chart.fromColumn)}
          top={objectTop(chart.y, chart.fromRow)}
        />
      ))}

      {drawings.map((drawing, index) => {
        if (drawing.kind === 'shape') {
          const shape = drawing.shape
          return (
            <Shape
              key={`shape:${index}`}
              shape={shape}
              id={index}
              zoom={zoom}
              left={objectLeft(shape.x, shape.width, shape.fromColumn)}
              top={objectTop(shape.y, shape.fromRow)}
            />
          )
        }
        const image = drawing.image
        if (!image.src) return null
        const width = image.width * zoom
        const height = image.height * zoom
        const left = objectLeft(image.x, image.width, image.fromColumn)
        const top = objectTop(image.y, image.fromRow)
        // A cropped picture shows only the part the file keeps: the image is scaled up
        // behind a frame of the anchor's size and shifted so the kept part fills it.
        if (image.crop) {
          const keptWidth = 1 - image.crop.left - image.crop.right
          const keptHeight = 1 - image.crop.top - image.crop.bottom
          const scaleX = width / keptWidth
          const scaleY = height / keptHeight
          return (
            <div
              key={`image:${image.fromRow}:${image.fromColumn}:${index}`}
              data-testid="image"
              style={{
                position: 'absolute',
                left,
                top,
                width,
                height,
                overflow: 'hidden',
                zIndex: 1,
                pointerEvents: 'none',
              }}
            >
              <img
                data-testid="image-source"
                src={image.src}
                alt=""
                style={{
                  position: 'absolute',
                  left: -image.crop.left * scaleX,
                  top: -image.crop.top * scaleY,
                  width: scaleX,
                  height: scaleY,
                  maxWidth: 'none',
                  objectFit: 'fill',
                }}
              />
            </div>
          )
        }
        return (
          <img
            key={`image:${image.fromRow}:${image.fromColumn}:${index}`}
            data-testid="image"
            src={image.src}
            alt=""
            style={{
              position: 'absolute',
              left,
              top,
              width,
              height,
              zIndex: 1,
              pointerEvents: 'none',
              objectFit: 'fill',
            }}
          />
        )
      })}

      <div
        data-testid="selection"
        style={{
          position: 'absolute',
          left: screenX(selection.column),
          top: screenY(selection.row),
          width: widths[selection.column],
          height: heights[selection.row],
          border: '2px solid #4c9aff',
          boxSizing: 'border-box',
          pointerEvents: 'none',
          zIndex: 3,
        }}
      />
    </div>
  )
}

function headerCell(column: number, left: number, width: number): ReactNode {
  return (
    <div
      key={column}
      data-testid="column-header"
      data-column={column}
      style={{
        position: 'absolute',
        top: 0,
        left,
        width,
        height: HEADER_HEIGHT,
        borderRight: GRID_LINE,
        fontSize: 11,
        lineHeight: `${HEADER_HEIGHT - 2}px`,
        textAlign: 'center',
        color: PAPER_INK,
      }}
    >
      {columnName(column)}
    </div>
  )
}

function rowHeader(row: number, top: number, height: number): ReactNode {
  return (
    <div
      key={row}
      data-testid="row-header"
      data-row={row}
      style={{
        position: 'absolute',
        top,
        left: 0,
        width: HEADER_WIDTH,
        height,
        borderBottom: GRID_LINE,
        fontSize: 11,
        lineHeight: `${Math.min(height, DEFAULT_ROW) - 2}px`,
        textAlign: 'center',
        color: PAPER_INK,
      }}
    >
      {row}
    </div>
  )
}

/** `offsets[c]` is where column `c` starts, and the last entry is the total. */
function offsets(sizes: number[]): number[] {
  const count = sizes.length - 1
  const out = new Array<number>(count + 2)
  out[1] = 0
  for (let index = 1; index <= count; index += 1) out[index + 1] = out[index] + (sizes[index] ?? 0)
  return out
}

function range(from: number, to: number): number[] {
  const out: number[] = []
  for (let value = from; value <= to; value += 1) out.push(value)
  return out
}



function diagonalBackground(border: ResolvedStyle['border'], zoom: number): string {
  const layers: string[] = []
  const line = (side: NonNullable<ResolvedStyle['border']['diagonalUp']>, to: string) => {
    const width = Math.max(1, side.width * zoom)
    return `linear-gradient(${to}, transparent calc(50% - ${width / 2}px), ${side.color} calc(50% - ${width / 2}px), ${side.color} calc(50% + ${width / 2}px), transparent calc(50% + ${width / 2}px))`
  }
  if (border.diagonalUp) layers.push(line(border.diagonalUp, 'to bottom right'))
  if (border.diagonalDown) layers.push(line(border.diagonalDown, 'to top right'))
  return layers.join(', ')
}

function gradientBackground(gradient: NonNullable<ResolvedStyle['fillGradient']>): string {
  const stops = gradient.stops
    .map((stop) => `${stop.color} ${Math.round(stop.position * 100)}%`)
    .join(', ')
  if (gradient.kind === 'path') return `radial-gradient(circle at center, ${stops})`
  const degree = 90 - (gradient.degree ?? 0)
  return `linear-gradient(${degree}deg, ${stops})`
}

function effectiveCellStyle(
  styleIndex: number,
  styles: ResolvedStyle[],
  extra?: ConditionalRule['style'],
  table?: TableFill,
): ResolvedStyle {
  const base = styles[styleIndex] ?? DEFAULT_STYLE
  const own: ResolvedStyle = extra ? mergeCellStyle(base, extra) : base
  if (!table) return own
  return {
    ...own,
    fill: own.fill ?? table.fill,
    color: table.color ?? own.color,
    bold: table.bold ?? own.bold,
    align: own.align ?? table.align,
    valign: own.valign ?? table.valign,
    ...(table.border || Object.keys(own.border).length > 0
      ? { border: { ...(table.border ?? {}), ...own.border } }
      : {}),
  }
}

function cellStyle(
  cell: Cell | undefined,
  styles: ResolvedStyle[],
  spill = false,
  spillDir: 'left' | 'right' | 'both' | null = null,
  extra?: ConditionalRule['style'],
  painted?: number,
  table?: TableFill,
  grid: string = GRID_LINE,
  zoom = 1,
  _row = 1,
  _column = 1,
  availableWidth = 0,
  rtl = false,
  rowStyle?: number,
  columnStyle?: number,
): CSSProperties {
  const styleIndex =
    painted ?? (cell && cell.style > 0 ? cell.style : (rowStyle ?? columnStyle ?? cell?.style ?? 0))
  void _row
  void _column
  const style = effectiveCellStyle(styleIndex, styles, extra, table)
  const rawSize = ((style.size * 4) / 3) * zoom
  let fontSize = rawSize
  if (style.shrink && !style.wrap && cell && availableWidth > 0) {
    const approx = Math.max(1, cell.display.length) * rawSize * 0.55
    const factor = Math.min(1, Math.max(0.2, (availableWidth - 8 * zoom) / approx))
    fontSize = rawSize * factor
  }
  const underlineStyle = style.underlineStyle
  const decoration = [style.underline ? 'underline' : '', style.strike ? 'line-through' : '']
    .filter(Boolean)
    .join(' ')
  const turned = style.rotation !== 0
  const side = (name: 'top' | 'right' | 'bottom' | 'left') => {
    const border = style.border[name]
    if (!border) return undefined
    const line = border.dash ?? 'solid'
    return `${border.width}px ${line} ${border.color}`
  }
  const background = style.fill ?? style.fillPattern?.background ?? undefined
  const backgroundImage = style.fillGradient
    ? gradientBackground(style.fillGradient)
    : style.fillPattern
      ? patternSvgUrl(style.fillPattern)
      : undefined
  const align = style.align
  const isBoolOrError = cell?.type === 'boolean' || cell?.type === 'error'
  const defaultAlign: 'left' | 'center' | 'right' = isBoolOrError
    ? 'center'
    : cell?.type === 'number'
      ? rtl
        ? 'left'
        : 'right'
      : rtl
        ? 'right'
        : 'left'
  const textAlign =
    align === 'justify' || align === 'distributed'
      ? 'justify'
      : align === 'center' || align === 'centerContinuous'
        ? 'center'
        : align === 'left' || align === 'fill'
          ? 'left'
          : align === 'right'
            ? 'right'
            : defaultAlign
  const justify =
    spillDir === 'left'
      ? 'flex-end'
      : spillDir === 'right'
        ? 'flex-start'
        : spillDir === 'both'
          ? 'center'
          : align === 'center' || align === 'centerContinuous'
            ? 'center'
            : align === 'right'
              ? 'flex-end'
              : align === 'left' || align === 'fill'
                ? 'flex-start'
                : defaultAlign === 'center'
                  ? 'center'
                  : defaultAlign === 'right'
                    ? 'flex-end'
                    : 'flex-start'
  const indentPx = (style.indent ?? 0) * fontSize
  const indentRight = align === 'right' || (align === null && defaultAlign === 'right')
  const pad = 4 * zoom
  const color = cell?.formatColor && !extra?.color ? cell.formatColor : style.color
  const verticalSpread = style.valign === 'justify' || style.valign === 'distributed'
  return {
    boxSizing: 'border-box',
    paddingLeft: pad + (indentRight ? 0 : indentPx),
    paddingRight: pad + (indentRight ? indentPx : 0),
    fontSize: `${fontSize}px`,
    // Quoted, because a family with a space in it is two identifiers without
    // them. The fallback keeps a machine without the font drawing something.
    fontFamily: fontStack(style.family) ?? undefined,
    lineHeight: `${lineHeightFor(style.size) * zoom * (fontSize / rawSize)}px`,
    color,
    background,
    ...(backgroundImage ? { backgroundImage } : {}),
    fontWeight: style.bold ? 600 : 400,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: decoration || 'none',
    ...(underlineStyle === 'double' || underlineStyle === 'doubleAccounting'
      ? { textDecorationStyle: 'double' as const }
      : {}),
    textAlign,
    ...(align === 'distributed' ? { textAlignLast: 'justify' as const } : {}),
    justifyContent: justify,
    whiteSpace: style.wrap ? 'pre-wrap' : 'nowrap',
    overflow: spill || (turned && !style.wrap) ? 'visible' : 'hidden',
    zIndex: spill || (turned && !style.wrap) ? 1 : undefined,
    display: 'flex',
    // A cell that names no vertical alignment takes the spreadsheet's default: the
    // bottom of its row.
    alignItems:
      verticalSpread
        ? 'flex-start'
        : style.valign === 'top'
          ? 'flex-start'
          : style.valign === 'middle'
            ? 'center'
            : 'flex-end',
    borderRight: side('right') ?? grid,
    borderBottom: side('bottom') ?? grid,
    borderTop: side('top'),
    borderLeft: side('left'),
  }
}

function mergeCellStyle(
  base: ResolvedStyle,
  extra: ConditionalRule['style'],
): ResolvedStyle {
  const next: ResolvedStyle = {
    ...base,
    ...extra,
    ...(extra.border ? { border: { ...base.border, ...extra.border } } : {}),
  }
  if (extra.fillPattern !== undefined) {
    next.fillPattern = extra.fillPattern
    next.fill = extra.fill ?? null
  } else if (extra.fill !== undefined) {
    next.fill = extra.fill
    if (extra.fillGradient === undefined) delete next.fillPattern
  }
  return next
}

const CONTENT_LAYER: CSSProperties = { position: 'relative', zIndex: 1 }

const HIGHLIGHT_STYLE: CSSProperties = {
  boxShadow:
    'inset 0 0 0 999px rgba(255, 204, 0, 0.32), inset 0 0 0 1px rgba(166, 120, 0, 0.8)',
}

const SEARCH_MATCH_STYLE: CSSProperties = {
  boxShadow:
    'inset 0 0 0 999px rgba(255, 214, 0, 0.45), inset 0 0 0 1px rgba(180, 130, 0, 0.9)',
}

const SEARCH_CURRENT_STYLE: CSSProperties = {
  boxShadow:
    'inset 0 0 0 999px rgba(255, 140, 0, 0.55), inset 0 0 0 2px rgba(190, 70, 0, 0.95)',
}

const PALETTE = ['#4c9aff', '#ff9f43', '#4caf50', '#e05252', '#9b59b6', '#00bcd4']

/**
 * One shape, drawn as its own tiny vector box. Rotation, arrowheads and the line's
 * direction are transforms and markers, which is why this is a vector and not a div.
 * The layer never takes the pointer, so a click still reaches the cell underneath.
 */
function Shape({
  shape,
  id,
  zoom,
  left,
  top,
}: {
  shape: SheetShape
  id: number
  zoom: number
  left: number
  top: number
}) {
  if (shape.width <= 0 && shape.height <= 0) return null

  // The viewBox is the shape in its own pixels, so the zoom scales its stroke, wedge and
  // text together when the element is drawn larger.
  const viewWidth = Math.max(1, shape.width)
  const viewHeight = Math.max(1, shape.height)
  // A vertical or horizontal line has no width or no height, and still has to draw.
  const width = Math.max(1, shape.width * zoom)
  const height = Math.max(1, shape.height * zoom)
  const gradient = shape.gradient
  const pattern = gradient ? null : (shape.fillPattern ?? null)
  const fill = gradient
    ? `url(#fill-${id})`
    : pattern
      ? `url(#pattern-${id})`
      : (shape.fill ?? 'none')
  const patternTileData = pattern ? patternTile(pattern) : null
  const stroke = shape.line?.color ?? 'none'
  const strokeWidth = shape.line?.width ?? 0
  const centre = `rotate(${shape.rotation} ${viewWidth / 2} ${viewHeight / 2})`

  return (
    <svg
      data-testid="shape"
      data-kind={shape.kind}
      width={width}
      height={height}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      style={{ position: 'absolute', left, top, overflow: 'visible', pointerEvents: 'none', zIndex: 1 }}
    >
      {gradient ? (
        <defs>
          <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="1" y2="0" gradientTransform={`rotate(${gradient.angle} 0.5 0.5)`}>
            <stop offset="0" stopColor={gradient.from} />
            <stop offset="1" stopColor={gradient.to} />
          </linearGradient>
        </defs>
      ) : null}

      {pattern && patternTileData ? (
        <defs>
          <pattern
            id={`pattern-${id}`}
            width={patternTileData.width}
            height={patternTileData.height}
            patternUnits="userSpaceOnUse"
          >
            <PatternTile pattern={pattern} />
          </pattern>
        </defs>
      ) : null}

      {shape.line && (shape.head || shape.tail) ? (
        <defs>
          <marker
            id={`head-${id}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={shape.line.color} />
          </marker>
        </defs>
      ) : null}

      <g transform={shape.rotation ? centre : undefined}>
        {shape.pointer ? (
          <polyline
            data-testid="shape-pointer"
            // The pointer first, the box over it, so the line comes out of the box.
            points={`${shape.pointer.ax},${shape.pointer.ay} ${shape.pointer.bx},${shape.pointer.by} ${shape.pointer.tipX},${shape.pointer.tipY}`}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {shape.kind === 'line' ? (
          <line
            x1={shape.flipH ? viewWidth : 0}
            y1={shape.flipV ? viewHeight : 0}
            x2={shape.flipH ? 0 : viewWidth}
            y2={shape.flipV ? 0 : viewHeight}
            stroke={stroke}
            strokeWidth={strokeWidth}
            markerStart={shape.head ? `url(#head-${id})` : undefined}
            markerEnd={shape.tail ? `url(#head-${id})` : undefined}
          />
        ) : shape.kind === 'path' && shape.path ? (
          <path
            d={shapePath(shape.path)}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : shape.kind === 'ellipse' ? (
          <ellipse
            cx={viewWidth / 2}
            cy={viewHeight / 2}
            rx={Math.max(0, viewWidth / 2 - strokeWidth / 2)}
            ry={Math.max(0, viewHeight / 2 - strokeWidth / 2)}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        ) : (
          <rect
            x={strokeWidth / 2}
            y={strokeWidth / 2}
            width={Math.max(0, viewWidth - strokeWidth)}
            height={Math.max(0, viewHeight - strokeWidth)}
            rx={shape.round}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        )}
        {shape.text ? (
          <ShapeText text={shape.text} width={viewWidth} height={viewHeight} />
        ) : null}
      </g>
    </svg>
  )
}

function shapePath(commands: ShapePathCommand[]): string {
  return commands
    .map((command) =>
      command.type === 'curve'
        ? `C ${command.x1} ${command.y1} ${command.x2} ${command.y2} ${command.x} ${command.y}`
        : `${command.type === 'move' ? 'M' : 'L'} ${command.x} ${command.y}`,
    )
    .join(' ')
}

/** One run of a rich-text cell: only what the run overrides, the cell supplies the rest. */
function runStyle(run: TextRun, zoom: number): CSSProperties {
  const decoration = [run.underline ? 'underline' : '', run.strike ? 'line-through' : '']
    .filter(Boolean)
    .join(' ')
  return {
    fontWeight: run.bold === undefined ? undefined : run.bold ? 600 : 400,
    fontStyle: run.italic === undefined ? undefined : run.italic ? 'italic' : 'normal',
    textDecoration: decoration || undefined,
    ...(run.underlineStyle === 'double' || run.underlineStyle === 'doubleAccounting'
      ? { textDecorationStyle: 'double' as const }
      : {}),
    fontSize: run.size ? `${((run.size * 4) / 3) * zoom}px` : undefined,
    fontFamily: run.family ? fontStack(run.family) ?? undefined : undefined,
    verticalAlign:
      run.vertAlign === 'superscript' ? 'super' : run.vertAlign === 'subscript' ? 'sub' : undefined,
    color: run.color,
  }
}

/** The text a shape carries: a svg line when it does not wrap, an html box when it does. */
function ShapeText({
  text,
  width,
  height,
}: {
  text: NonNullable<SheetShape['text']>
  width: number
  height: number
}) {
  const size = (text.size * 4) / 3
  const style = {
    fontSize: `${size}px`,
    fontFamily: '"Arial", sans-serif',
    fontWeight: text.bold ? 600 : 400,
    fontStyle: text.italic ? 'italic' : 'normal',
    // The file's own ink, because the sheet is the file's own paper.
    color: text.color,
  }

  if (text.paragraphs && text.paragraphs.length > 0) {
    return (
      <foreignObject x={2} y={0} width={Math.max(0, width - 4)} height={height}>
        <div
          data-testid="shape-text"
          style={{
            ...style,
            whiteSpace: 'pre-wrap',
            lineHeight: 1.2,
            overflow: 'hidden',
          }}
        >
          {text.paragraphs.map((paragraph, paragraphIndex) => (
            <div
              key={paragraphIndex}
              data-testid="shape-paragraph"
              style={{ textAlign: paragraph.align }}
            >
              {paragraph.runs.map((run, runIndex) => (
                <span
                  key={runIndex}
                  data-testid="shape-run"
                  style={{
                    fontSize: `${(run.size * 4) / 3}px`,
                    fontWeight: run.bold ? 600 : 400,
                    fontStyle: run.italic ? 'italic' : 'normal',
                    color: run.color,
                  }}
                >
                  {run.value}
                </span>
              ))}
            </div>
          ))}
        </div>
      </foreignObject>
    )
  }

  if (text.wrap) {
    return (
      <foreignObject x={2} y={0} width={Math.max(0, width - 4)} height={height}>
        <div
          data-testid="shape-text"
          style={{
            ...style,
            textAlign: text.align,
            whiteSpace: 'pre-wrap',
            lineHeight: 1.2,
            overflow: 'hidden',
          }}
        >
          {text.value}
        </div>
      </foreignObject>
    )
  }

  return (
    <text
      data-testid="shape-text"
      x={text.align === 'center' ? width / 2 : text.align === 'right' ? width - 2 : 2}
      y={height / 2}
      textAnchor={text.align === 'center' ? 'middle' : text.align === 'right' ? 'end' : 'start'}
      dominantBaseline="central"
      fill={text.color}
      style={style}
    >
      {text.value}
    </text>
  )
}

/** A chart drawn from the values, series names and categories the file cached for it. */
function Chart({
  chart,
  left,
  top,
}: {
  chart: SheetChart
  left: number
  top: number
}) {
  const palette = chart.palette?.length ? chart.palette : PALETTE
  const seriesColor = (index: number) => chart.colors?.[index] ?? palette[index % palette.length]
  const scatterSeries =
    chart.kind === 'scatter'
      ? chart.series
          .map((values, index) => ({
            values,
            xs: chart.xValues?.[index] ?? [],
            index,
          }))
          .filter((entry) => entry.values.length > 0 && entry.xs.length > 0)
          .map((entry) => {
            const count = Math.min(entry.values.length, entry.xs.length)
            return {
              values: entry.values.slice(0, count),
              xs: entry.xs.slice(0, count),
              index: entry.index,
            }
          })
      : []
  const series =
    chart.kind === 'scatter'
      ? scatterSeries.map((entry) => entry.values)
      : chart.series.filter((values) => values.length > 0)
  const extraPlots = chart.extraPlots ?? []
  const extraCounts = extraPlots.map((plot) => plot.series.filter((values) => values.length > 0).length)
  const extra = extraPlots.flatMap((plot, plotIndex) => {
    const start =
      series.length + extraCounts.slice(0, plotIndex).reduce((total, count) => total + count, 0)
    return plot.series
      .filter((values) => values.length > 0)
      .map((values, index) => ({
        kind: plot.kind,
        values,
        name: plot.names[index] ?? '',
        color: plot.colors?.[index] ?? palette[(start + index) % palette.length],
      }))
  })
  const allSeries = [...series, ...extra.map((entry) => entry.values)]
  let valueCount = 0
  for (const values of allSeries) if (values.length > valueCount) valueCount = values.length
  if (allSeries.length === 0 || valueCount === 0 || chart.width <= 0 || chart.height <= 0) return null

  const box: CSSProperties = {
    position: 'absolute',
    left,
    top,
    width: chart.width,
    height: chart.height,
    zIndex: 2,
    background: PAPER,
    border: '1px solid #c0c0c0',
    boxSizing: 'border-box',
    overflow: 'hidden',
  }

  const titleHeight = 24
  const title = chart.title ? (
    <div
      data-testid="chart-title"
      style={{
        height: titleHeight,
        lineHeight: `${titleHeight}px`,
        padding: '0 8px',
        textAlign: 'center',
        fontSize: 14,
        color: '#333333',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {chart.title}
    </div>
  ) : null
  const plotStyle: CSSProperties = chart.title
    ? { height: `calc(100% - ${titleHeight}px)` }
    : { height: '100%' }
  if (chart.kind === 'pie' || chart.kind === 'doughnut') {
    const values = series.flat()
    const data = values.map((value, index) => ({
      name: chart.categories[index] ?? String(index + 1),
      value: Math.abs(value),
      color: palette[index % palette.length],
    }))
    const plotHeight = chart.height - (chart.title ? titleHeight : 0)
    const legendWidth = Math.min(160, Math.max(72, Math.round(chart.width * 0.35)))
    const pieSize = Math.max(8, Math.min(chart.width - legendWidth, plotHeight) - 8)

    return (
      <div data-testid="chart" data-kind={chart.kind} style={box}>
        {title}
        <div style={{ ...plotStyle, display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: '1 1 auto', minWidth: 0, height: '100%' }}>
            {chart.kind === 'doughnut' ? (
              <DonutChart
                data={data}
                size={pieSize}
                thickness={Math.max(2, Math.min(20, Math.round(pieSize * 0.25)))}
                withTooltip
                withLegend={false}
                tooltipAnimationDuration={0}
                style={{ height: '100%', width: '100%', minHeight: 0 }}
              />
            ) : (
              <PieChart
                data={data}
                size={pieSize}
                withTooltip
                withLegend={false}
                tooltipAnimationDuration={0}
                style={{ height: '100%', width: '100%', minHeight: 0 }}
              />
            )}
          </div>
          {data.length > 0 ? (
            <div
              data-testid="pie-legend"
              style={{
                flex: '0 0 auto',
                width: legendWidth,
                maxHeight: '100%',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                padding: '0 4px',
                boxSizing: 'border-box',
              }}
            >
              {data.map((entry, index) => (
                <div
                  key={index}
                  data-testid="pie-legend-item"
                  style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, minWidth: 0 }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      flex: '0 0 10px',
                      background: entry.color,
                      display: 'inline-block',
                    }}
                  />
                  <span style={{ overflowWrap: 'anywhere' }}>{entry.name}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  const chartLegend = {
    position: 'right' as const,
    verticalAlign: 'middle' as const,
    layout: 'vertical' as const,
    wrapperStyle: { width: Math.min(200, chart.width * 0.4), maxHeight: '100%', overflow: 'hidden' },
  }
  if (chart.kind === 'scatter') {
    const data = scatterSeries.map((entry, position) => ({
      name: chart.names[entry.index] || `Series ${position + 1}`,
      color: seriesColor(entry.index),
      data: entry.xs.map((x, point) => ({ x, y: entry.values[point] ?? 0 })),
    }))
    const withLegend = chart.names.some((name) => name.length > 0)

    return (
      <div data-testid="chart" data-kind="scatter" style={box}>
        {title}
        <div style={plotStyle}>
          <ScatterChart
            data={data}
            dataKey={{ x: 'x', y: 'y' }}
            gridAxis="x"
            tickLine="none"
            textColor="black"
            gridColor="gray.3"
            withLegend={withLegend}
            legendProps={chartLegend}
            styles={{ legendItemName: { fontSize: 10, overflowWrap: 'anywhere' as const } }}
            tooltipAnimationDuration={0}
            style={{ height: '100%' }}
          />
        </div>
      </div>
    )
  }

  if (chart.kind === 'radar') {
    const keys = series.map((_, index) => `s${index}`)
    const data = Array.from({ length: valueCount }, (_, point) => {
      const row: Record<string, string | number | null> = {
        category: chart.categories[point] ?? String(point + 1),
      }
      series.forEach((values, index) => {
        row[keys[index]!] = values[point] ?? null
      })
      return row
    })
    const radarSeries = keys.map((name, index) => ({
      name,
      color: seriesColor(index),
      label: chart.names[index] || `Series ${index + 1}`,
    }))
    const withLegend = chart.names.some((name) => name.length > 0)

    return (
      <div data-testid="chart" data-kind="radar" style={box}>
        {title}
        <div style={plotStyle}>
          <RadarChart
            data={data}
            dataKey="category"
            series={radarSeries}
            withLegend={withLegend}
            legendProps={chartLegend}
            withTooltip
            textColor="black"
            gridColor="gray.3"
            tooltipAnimationDuration={0}
            style={{ height: '100%' }}
          />
        </div>
      </div>
    )
  }

  const keys = allSeries.map((_, index) => `s${index}`)
  const data = Array.from({ length: valueCount }, (_, point) => {
    const row: Record<string, string | number | null> = {
      category: chart.categories[point] ?? String(point + 1),
    }
    allSeries.forEach((values, index) => {
      row[keys[index]] = values[point] ?? null
    })
    return row
  })
  const named = allSeries.map((_, index) => {
    const added = index >= series.length ? extra[index - series.length] : undefined
    return {
      name: keys[index],
      color: added ? added.color : seriesColor(index),
      label: added ? added.name || `Series ${index + 1}` : chart.names[index] || `Series ${index + 1}`,
    }
  })
  const primaryType =
    chart.kind === 'line' ? ('line' as const) : chart.kind === 'area' ? ('area' as const) : ('bar' as const)
  const compositeSeries = named.map((entry, index) => ({
    ...entry,
    type: index < series.length ? primaryType : extra[index - series.length]!.kind,
  }))
  const withLegend =
    chart.names.some((name) => name.length > 0) || extra.some((entry) => entry.name.length > 0)
  const axis = {
    angle: -30,
    textAnchor: 'end' as const,
    interval: 0,
    height: 64,
    tick: { fontSize: 10 },
  }
  const shared = {
    data,
    dataKey: 'category',
    series: named,
    gridAxis: 'x' as const,
    tickLine: 'none' as const,
    textColor: 'black',
    gridColor: 'gray.3',
    xAxisProps: axis,
    withLegend,
    legendProps: chartLegend,
    styles: { legendItemName: { fontSize: 10, overflowWrap: 'anywhere' as const } },
    tooltipAnimationDuration: 0,
    style: { height: '100%' },
  }

  return (
    <div data-testid="chart" data-kind={chart.kind} style={box}>
      {title}
      <div style={plotStyle}>
        {extra.length > 0 ? (
          <CompositeChart
            {...shared}
            series={compositeSeries}
            withDots={false}
            strokeWidth={2}
            curveType="linear"
          />
        ) : chart.kind === 'bar' ? (
          <BarChart {...shared} />
        ) : chart.kind === 'area' ? (
          <AreaChart
            {...shared}
            withDots={false}
            strokeWidth={2}
            curveType="linear"
            withGradient={false}
          />
        ) : (
          <LineChart {...shared} withDots={false} strokeWidth={2} curveType="linear" />
        )}
      </div>
    </div>
  )
}

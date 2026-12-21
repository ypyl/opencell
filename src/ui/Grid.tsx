import { useVirtualizer } from '@tanstack/react-virtual'
import { BarChart, CompositeChart, LineChart, PieChart } from '@mantine/charts'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DEFAULT_STYLE, fontStack, lineHeightFor, type ResolvedStyle } from '../model/style'
import { cellKey, sameRange, type Cell, type FilterTarget, type InternalLink, type MergeRange, type Sheet, type SheetChart, type SheetImage, type ShapePathCommand, type SheetShape, type TextRun } from '../model/types'
import { conditionalStyle, type ConditionalRule } from '../model/conditional'
import { columnName } from './column-name'
import type { HighlightRange } from './highlights'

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

/**
 * A turned label needs its own box: a vertical turn lays out through writing mode so
 * the label has its natural thickness and full length, while other angles rotate a
 * content-sized span that must not shrink to the column width and be clipped.
 */
function turnedTextStyle(turn: number): CSSProperties {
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
  /** Text the user typed, keyed by `row:column`, for this sheet only. */
  edits?: Map<string, string>
  onEdit?: (cell: { row: number; column: number }, value: string) => void
  onRefuse?: (reason: string) => void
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
  align: 'left' | 'center' | 'right' | null
  valign: 'top' | 'middle' | 'bottom' | null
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
    const border: ResolvedStyle['border'] = {}
    const outer = table.tableBorder ?? {}
    if (row === table.fromRow && outer.top) border.top = outer.top
    if (row === table.toRow && outer.bottom) border.bottom = outer.bottom
    if (column === table.fromColumn && outer.left) border.left = outer.left
    if (column === table.toColumn && outer.right) border.right = outer.right
    if (column < table.toColumn && table.verticalBorder) border.right = table.verticalBorder
    if (
      row > table.fromRow &&
      row < table.toRow &&
      !inTotal &&
      row < (totalRowCount > 0 ? totalStart : table.toRow) &&
      table.horizontalBorder
    ) {
      border.bottom = table.horizontalBorder
    }
    if (row === table.fromRow && table.headerBorder) {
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

    if (row === table.fromRow) {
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
    }
    return {
      fill,
      color: table.dataColor ?? null,
      bold: table.dataBold ?? null,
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
  edits,
  onEdit,
  onRefuse,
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
  const [ownSelection, setOwnSelection] = useState({ row: 1, column: 1 })
  const selection = controlled ?? ownSelection
  const select = (cell: { row: number; column: number }) => {
    if (!controlled) setOwnSelection(cell)
    onSelect?.(cell)
  }
  const [draft, setDraft] = useState<string | null>(null)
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
      return { number, offset: columnX[number] - bodyX, size: widths[number] ?? 0 }
    })
    .filter((item) => item.size > 0)

  const frozenRowsList: Item[] = range(1, frozenRows).map((number) => ({
    number,
    offset: rowY[number],
    size: rowY[number + 1] - rowY[number],
  }))

  const frozenColumnsList: Item[] = range(1, frozenColumns).map((number) => ({
    number,
    offset: columnX[number],
    size: columnX[number + 1] - columnX[number],
  }))

  const valueAt = (row: number, column: number): string =>
    edits?.get(cellKey(row, column)) ?? sheet.cells.get(cellKey(row, column))?.display ?? ''

  const highlightedAt = (row: number, column: number): boolean =>
    highlights?.some(
      (range) => row >= range.r1 && row <= range.r2 && column >= range.c1 && column <= range.c2,
    ) ?? false

  const mergeHighlighted = (merge: MergeRange): boolean =>
    highlights?.some(
      (range) =>
        range.r1 <= merge.r2 && range.r2 >= merge.r1 && range.c1 <= merge.c2 && range.c2 >= merge.c1,
    ) ?? false

  const screenX = (column: number) =>
    HEADER_WIDTH + columnX[column] - (column > frozenColumns ? offset.left : 0)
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

  const startEdit = (initial?: string) => {
    const cell = sheet.cells.get(cellKey(selection.row, selection.column))
    if (cell?.formula) {
      onRefuse?.('That cell holds a formula. This product cannot recalculate, so it is read only.')
      return
    }
    setDraft(initial ?? valueAt(selection.row, selection.column))
  }

  const commit = (rowStep: number, columnStep: number) => {
    if (draft !== null) onEdit?.({ row: selection.row, column: selection.column }, draft)
    setDraft(null)
    if (rowStep !== 0 || columnStep !== 0) move(rowStep, columnStep)
  }

  const handledFocus = useRef<string | null>(null)
  useEffect(() => {
    if (!focus) {
      handledFocus.current = null
      return
    }
    if (handledFocus.current === focus.key) return
    handledFocus.current = focus.key
    if (draft !== null) commit(0, 0)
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
    if (draft !== null) return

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
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      startEdit()
      return
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      startEdit(event.key)
    }
  }

  const mergeAnchors = useMemo(
    () => new Set(sheet.merges.map((merge) => cellKey(merge.r1, merge.c1))),
    [sheet],
  )

  /** Text spills right while the neighbours hold nothing and no merge sits there. */
  const canSpill = (row: number, column: number, cell: Cell | undefined): boolean => {
    if (!cell || cell.type !== 'text') return false
    if (
      (styles[cell.style] ?? DEFAULT_STYLE).wrap ||
      valueAt(row, column).includes('\n')
    ) {
      return false
    }
    if (mergeAnchors.has(cellKey(row, column))) return false

    const last = Math.min(sheet.columnCount, column + SPILL_LIMIT)
    for (let next = column + 1; next <= last; next += 1) {
      const key = cellKey(row, next)
      if (sheet.cells.has(key) || mergeAnchors.has(key) || coveredAt(row, next)) return false
    }
    return true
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
          const spill = canSpill(row.number, column.number, cell)
          const extra = conditionalStyle(cell, sheet.conditional, row.number, column.number)
          const breaksLines =
            (styles[cell?.style ?? 0] ?? DEFAULT_STYLE).wrap ||
            valueAt(row.number, column.number).includes('\n')
          // The text turns, not the cell, so the fill and the borders stay square.
          const turn = (styles[cell?.style ?? 0] ?? DEFAULT_STYLE).rotation
          const highlighted = highlightedAt(row.number, column.number)
          const cellId = cellKey(row.number, column.number)
          const accounting =
            cell?.accounting && !edits?.has(cellId) ? cell.accounting : null
          const comment = sheet.comments?.get(cellId)
          const commentText = comment
            ? comment.author
              ? `${comment.author}:\n${comment.text}`
              : comment.text
            : undefined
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
          return (
            <div
              key={column.number}
              data-testid="cell"
              data-row={row.number}
              data-column={column.number}
              data-spill={spill ? 'true' : undefined}
              data-highlighted={highlighted ? 'true' : undefined}
              data-search-match={searchMatched ? 'true' : undefined}
              data-search-current={searchCurrent ? 'true' : undefined}
              onMouseDown={() => {
                select({ row: row.number, column: column.number })
                setDraft(null)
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
                  extra ?? undefined,
                  painted,
                  tableFill(sheet.tables, row.number, column.number),
                  sheet.gridlines ? GRID_LINE : NO_LINE,
                  zoom,
                ),
                ...(highlighted ? HIGHLIGHT_STYLE : {}),
                ...(searchMatched ? SEARCH_MATCH_STYLE : {}),
                ...(searchCurrent ? SEARCH_CURRENT_STYLE : {}),
              }}
            >
              {cell?.link ? (
                <a
                  data-testid="link"
                  href={cell.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  onClick={(event) => event.stopPropagation()}
                  style={breaksLines ? LINK_WRAP : LINK}
                >
                  {valueAt(row.number, column.number)}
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
                  style={breaksLines ? LINK_WRAP : LINK}
                >
                  {valueAt(row.number, column.number)}
                </a>
              ) : accounting ? (
                <span
                  data-testid="accounting"
                  style={{
                    ...TEXT,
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
                  style={{
                    ...(spill ? SPILL_TEXT : breaksLines ? WRAP_TEXT : NOWRAP_TEXT),
                    // CSS turns clockwise and the file counts the other way round.
                    ...(turn ? turnedTextStyle(turn) : {}),
                  }}
                >
                  {cell?.runs && !edits?.has(cellKey(row.number, column.number))
                    ? cell.runs.map((run, index) => (
                        <span key={index} style={runStyle(run, zoom)}>
                          {run.text}
                        </span>
                      ))
                    : valueAt(row.number, column.number)}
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
                  ▾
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
              ...cellStyle(cell, styles, false, undefined, painted, undefined, sheet.gridlines ? GRID_LINE : NO_LINE, zoom),
              ...(highlighted ? HIGHLIGHT_STYLE : {}),
              ...(searchMatched ? SEARCH_MATCH_STYLE : {}),
              ...(searchCurrent ? SEARCH_CURRENT_STYLE : {}),
            }}
          >
            <span style={TEXT}>
              {cell?.runs && !edits?.has(cellKey(merge.r1, merge.c1))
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
          left: HEADER_WIDTH + frozenWidth,
          right: 0,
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
            left: HEADER_WIDTH,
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
            left: HEADER_WIDTH + frozenWidth,
            right: 0,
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
            left: HEADER_WIDTH,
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
            left: frozenWidth,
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
              left: 0,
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
          left={HEADER_WIDTH + chart.x * zoom - (chart.fromColumn > frozenColumns ? offset.left : 0)}
          top={HEADER_HEIGHT + chart.y * zoom - (chart.fromRow > frozenRows ? offset.top : 0)}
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
              left={HEADER_WIDTH + shape.x * zoom - (shape.fromColumn > frozenColumns ? offset.left : 0)}
              top={HEADER_HEIGHT + shape.y * zoom - (shape.fromRow > frozenRows ? offset.top : 0)}
            />
          )
        }
        const image = drawing.image
        if (!image.src) return null
        const left = HEADER_WIDTH + image.x * zoom - (image.fromColumn > frozenColumns ? offset.left : 0)
        const top = HEADER_HEIGHT + image.y * zoom - (image.fromRow > frozenRows ? offset.top : 0)
        const width = image.width * zoom
        const height = image.height * zoom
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

      {draft !== null ? (
        <input
          data-testid="editor"
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => commit(0, 0)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commit(1, 0)
            } else if (event.key === 'Tab') {
              event.preventDefault()
              commit(0, 1)
            } else if (event.key === 'Escape') {
              event.preventDefault()
              setDraft(null)
            }
          }}
          style={{
            position: 'absolute',
            left: screenX(selection.column),
            top: screenY(selection.row),
            width: widths[selection.column],
            height: heights[selection.row],
            border: '2px solid #4c9aff',
            boxSizing: 'border-box',
            background: PAPER,
            color: '#000000',
            fontSize: `px`,
            padding: `0 px`,
            zIndex: 4,
          }}
        />
      ) : null}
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


function cellStyle(
  cell: Cell | undefined,
  styles: ResolvedStyle[],
  spill = false,
  extra?: ConditionalRule['style'],
  painted?: number,
  table?: TableFill,
  grid: string = GRID_LINE,
  zoom = 1,
): CSSProperties {
  const base = styles[painted ?? cell?.style ?? 0] ?? DEFAULT_STYLE
  const own: ResolvedStyle = extra
    ? {
        ...base,
        ...extra,
        ...(extra.border ? { border: { ...base.border, ...extra.border } } : {}),
      }
    : base
  // A table's style is the weakest layer: the sheet's paper, then the table, then the
  // cell's own appearance.
  const style: ResolvedStyle = table
    ? {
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
    : own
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

  return {
    boxSizing: 'border-box',
    padding: `0 ${4 * zoom}px`,
    fontSize: `${((style.size * 4) / 3) * zoom}px`,
    // Quoted, because a family with a space in it is two identifiers without
    // them. The fallback keeps a machine without the font drawing something.
    fontFamily: fontStack(style.family) ?? undefined,
    lineHeight: `${lineHeightFor(style.size) * zoom}px`,
    color: style.color,
    background: style.fill ?? undefined,
    fontWeight: style.bold ? 600 : 400,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: decoration || 'none',
    textAlign: style.align ?? (cell?.type === 'number' ? 'right' : 'left'),
    justifyContent: style.align === 'center' ? 'center' : style.align === 'right' ? 'flex-end' : 'flex-start',
    whiteSpace: style.wrap ? 'pre-wrap' : 'nowrap',
    overflow: spill || (turned && !style.wrap) ? 'visible' : 'hidden',
    zIndex: spill || (turned && !style.wrap) ? 1 : undefined,
    display: 'flex',
    // A cell that names no vertical alignment takes the spreadsheet's default: the
    // bottom of its row.
    alignItems:
      style.valign === 'top' ? 'flex-start' : style.valign === 'middle' ? 'center' : 'flex-end',
    borderRight: side('right') ?? grid,
    borderBottom: side('bottom') ?? grid,
    borderTop: side('top'),
    borderLeft: side('left'),
  }
}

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
  const fill = gradient ? `url(#fill-${id})` : (shape.fill ?? 'none')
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
          <polygon
            data-testid="shape-pointer"
            // The wedge first, the box over it, so the tail comes out of the box.
            // shortcut: the two adjustments that curve its sides are ignored, and the
            // straight wedge is not legible on a box this small.
            points={`${shape.pointer.ax},${shape.pointer.ay} ${shape.pointer.bx},${shape.pointer.by} ${shape.pointer.tipX},${shape.pointer.tipY}`}
            fill={shape.fill ?? 'none'}
            stroke={stroke}
            strokeWidth={strokeWidth}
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
    fontSize: run.size ? `${((run.size * 4) / 3) * zoom}px` : undefined,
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
  const series = chart.series.filter((values) => values.length > 0)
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
  if (chart.kind === 'pie') {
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
      <div data-testid="chart" data-kind="pie" style={box}>
        {title}
        <div style={{ ...plotStyle, display: 'flex', alignItems: 'center' }}>
          <div style={{ flex: '1 1 auto', minWidth: 0, height: '100%' }}>
            <PieChart
              data={data}
              size={pieSize}
              withTooltip
              withLegend={false}
              tooltipAnimationDuration={0}
              style={{ height: '100%', width: '100%', minHeight: 0 }}
            />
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
  const compositeSeries = named.map((entry, index) => ({
    ...entry,
    type: index < series.length ? (chart.kind === 'line' ? ('line' as const) : ('bar' as const)) : extra[index - series.length]!.kind,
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
    legendProps: {
      position: 'right' as const,
      verticalAlign: 'middle' as const,
      layout: 'vertical' as const,
      wrapperStyle: { width: Math.min(200, chart.width * 0.4), maxHeight: '100%', overflow: 'hidden' },
    },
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
        ) : (
          <LineChart {...shared} withDots={false} strokeWidth={2} curveType="linear" />
        )}
      </div>
    </div>
  )
}

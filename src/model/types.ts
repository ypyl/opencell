import { DEFAULT_STYLE, type BorderSide, type FillPattern, type ResolvedStyle } from './style'
import type { ConditionalRule } from './conditional'

export type InternalLink = { sheet: string; row: number; column: number }

export type CellComment = { text: string; author: string | null; replies?: number }

export type CellValidation = { promptTitle?: string; prompt?: string; list?: string[]; showDropdown?: boolean }

export type CellType = 'text' | 'number' | 'boolean' | 'error'

export type Cell = {
  type: CellType
  /** The value the file stores, already converted to a JavaScript primitive. */
  value: string | number | boolean
  /** What the grid draws, after the file's number format. */
  display: string
  /**
   * For an accounting format with a fill token, the text drawn at the cell's
   * left and right edges. `display` keeps the uninterrupted text.
   */
  accounting?: { left: string; right: string }
  /** An index into the workbook's `styles`. */
  style: number
  /** True when the value came from a formula. */
  formula?: boolean
  /** The runs of a string set in more than one typeface, or absent for plain text. */
  runs?: TextRun[]
  /** Colour the number format's section names for this cell's displayed text. */
  formatColor?: string
  /** A target the file points this cell at, already checked against the allowed schemes. */
  link?: string
  /** A cell in this workbook an internal link points at, resolved and checked. */
  internalLink?: InternalLink
}

export type TextRun = {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  underlineStyle?: 'single' | 'double' | 'singleAccounting' | 'doubleAccounting'
  strike?: boolean
  /** Font family the run names, or absent to inherit the cell's. */
  family?: string | null
  vertAlign?: 'superscript' | 'subscript'
  /** Points, the same unit a style's size uses. */
  size?: number
  color?: string
}

export type MergeRange = { r1: number; c1: number; r2: number; c2: number }

export type FilterTarget = { range: MergeRange; column: number }

export const sameRange = (a: MergeRange, b: MergeRange): boolean =>
  a.r1 === b.r1 && a.c1 === b.c1 && a.r2 === b.r2 && a.c2 === b.c2

/** Clamp a range to a one-based sheet rectangle, or null when it falls outside it. */
export function clampRange(range: MergeRange, rows: number, columns: number): MergeRange | null {
  const values = [range.r1, range.r2, range.c1, range.c2]
  if (!values.every(Number.isFinite)) return null
  const r1 = Math.max(1, Math.min(range.r1, range.r2))
  const r2 = Math.min(rows, Math.max(range.r1, range.r2))
  const c1 = Math.max(1, Math.min(range.c1, range.c2))
  const c2 = Math.min(columns, Math.max(range.c1, range.c2))
  if (r1 > r2 || c1 > c2) return null
  return { r1, c1, r2, c2 }
}

export type Sheet = {
  name: string
  /** The part this sheet came from. Empty when the format cannot be written. */
  part: string
  hidden: boolean
  rowCount: number
  columnCount: number
  /** Pixels, indexed by column, 1-based. Index 0 is unused. */
  columnWidths: number[]
  /** Pixels, indexed by row, 1-based. Index 0 is unused. */
  rowHeights: number[]
  /** Sparse: a key exists only for a cell the file populates. Keys are `row:column`, both 1-based. */
  cells: Map<string, Cell>
  /** Ranges the file draws as one cell, corners inclusive and 1-based. */
  merges: MergeRange[]
  /** Rows and columns the file keeps in view. Zero means the sheet scrolls whole. */
  frozen: { rows: number; columns: number }
  /** Row numbers the file hides, 1-based. */
  hiddenRows: number[]
  /** Column numbers the file hides, 1-based. */
  hiddenColumns: number[]
  /** Pictures the file anchors to a cell, already resolved to pixels and a source. */
  images: SheetImage[]
  /** The conditional rules that can style a cell of this sheet. */
  conditional: ConditionalRule[]
  /** Charts the file anchors to a cell, with the values it cached for them. */
  charts: SheetChart[]
  /** Shapes the file anchors to a cell, already resolved to pixels and colours. */
  shapes: SheetShape[]
  /** Shapes the file carries that this product does not draw, for the notice. */
  skippedShapes: number
  /**
   * Cells the file paints and leaves empty, key to style index, with the same keys as
   * `cells`. They draw their fill and border and hold no value.
   */
  painted: Map<string, number>
  /** The colour the file gives this sheet's tab, or null. */
  tabColor: string | null
  protected: boolean
  /** False when the sheet's view hides its gridlines. */
  gridlines: boolean
  /** The zoom the file saves for this sheet: 1 is 100%. */
  zoom: number
  /** Tables the file defines, whose style paints cells that carry no fill of their own. */
  tables: SheetTable[]
  /** Notes attached to cells, keyed `row:column`; absent when the sheet has none. */
  comments?: Map<string, CellComment>
  /** Validation prompts and list constraints, keyed `row:column`; absent when none. */
  validations?: Map<string, CellValidation>
  /** True when the sheet view hides numeric zeros. */
  hiddenZeros?: boolean
  /** False when the sheet view hides the row and column headers. */
  showHeaders?: boolean
  /** True when the sheet's view saves right-to-left direction. */
  rightToLeft?: boolean
  /** The active cell the sheet view saves. */
  activeCell?: { row: number; column: number }
  /** The top-left cell the sheet view saves as its scroll origin. */
  scrollCell?: { row: number; column: number }
  /** Style indices for whole rows and columns, keyed by 1-based number. */
  rowStyles?: Map<number, number>
  columnStyles?: Map<number, number>
  /** True when the file counts date serials from 1904. */
  date1904?: boolean
  /** The ranges auto-filter headers cover, header rows inclusive; absent when none. */
  autoFilters?: MergeRange[]
}

export type SheetTable = {
  fromRow: number
  fromColumn: number
  toRow: number
  toColumn: number
  headerFill: string | null
  headerColor: string | null
  headerBold: boolean
  /** Emphasis the table's first and last columns carry, when the table turns it on. */
  firstColumnBold?: boolean
  firstColumnColor?: string
  lastColumnBold?: boolean
  lastColumnColor?: string
  /** The fill the first striped data row takes, or null when the table draws none. */
  bandFill: string | null
  /** The fill the second striped data row takes, or null when the style uses one tone. */
  bandAltFill: string | null
  banded: boolean
  /** Horizontal alignment the header dxf names, or null when it names none. */
  headerAlign: import('./style').HorizontalAlign | null
  /** Vertical alignment the header dxf names, or null when it names none. */
  headerValign: import('./style').VerticalAlign | null
  /** Horizontal alignment the data dxf names, or null when it names none. */
  dataAlign: import('./style').HorizontalAlign | null
  /** Vertical alignment the data dxf names, or null when it names none. */
  dataValign: import('./style').VerticalAlign | null
  /** Whole-table dxf fill, colour and weight for data rows. */
  dataFill?: string | null
  dataColor?: string | null
  dataBold?: boolean | null
  /** Whole-table dxf outer border, applied where the cell has no border of its own. */
  tableBorder?: ResolvedStyle['border'] | null
  /** Whole-table dxf inner rules between neighbouring cells. */
  verticalBorder?: BorderSide | null
  horizontalBorder?: BorderSide | null
  /** Header row dxf border, drawn over the whole-table border. */
  headerBorder?: ResolvedStyle['border'] | null
  /** True when the table draws alternating column bands. */
  columnStripes?: boolean
  /** True when the table emphasises its first column. */
  firstColumn?: boolean
  /** True when the table emphasises its last column. */
  lastColumn?: boolean
  /** Number of header rows the table declares; 0 means no header row. */
  headerRowCount?: number
  /** Totals rows styled by a workbook-defined table style's totalRow dxf. */
  totalRowCount?: number
  totalFill?: string | null
  totalColor?: string | null
  totalBold?: boolean | null
  totalBorder?: ResolvedStyle['border'] | null
  /** The table's own auto-filter range, when its header carries filter controls. */
  autoFilter?: MergeRange
}

export type ShapeTextRun = {
  value: string
  size: number
  bold: boolean
  italic: boolean
  color: string
}

export type ShapeTextParagraph = {
  align: 'left' | 'center' | 'right'
  runs: ShapeTextRun[]
}

export type ShapeText = {
  value: string
  size: number
  bold: boolean
  italic: boolean
  color: string
  align: 'left' | 'center' | 'right'
  wrap: boolean
  /** Rich paragraphs and runs, present when the shape text has more than one paragraph or run. */
  paragraphs?: ShapeTextParagraph[]
}

export type ShapePathCommand =
  | { type: 'move'; x: number; y: number }
  | { type: 'line'; x: number; y: number }
  | { type: 'curve'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }

export type SheetShape = {
  fromRow: number
  fromColumn: number
  /** Pixels from the top and left of the sheet content. */
  x: number
  y: number
  width: number
  height: number
  kind: 'rectangle' | 'ellipse' | 'line' | 'path'
  /** The outline of a path shape in pixels relative to its own top left corner. */
  path?: ShapePathCommand[]
  /** File drawing order among pictures and shapes; lower draws first. */
  order?: number
  /** Corner radius in pixels, a rounded rectangle only. */
  round: number
  fill: string | null
  /** A repeating pattern fill over the shape, when the file names one. */
  fillPattern?: FillPattern
  gradient: { from: string; to: string; angle: number } | null
  line: { color: string; width: number } | null
  /** An arrowhead at the start of a line. */
  head: boolean
  /** An arrowhead at its end. */
  tail: boolean
  /** A line runs corner to corner of its box; these say which way. */
  flipH: boolean
  flipV: boolean
  /** Degrees, clockwise, about the shape's centre. */
  rotation: number
  text: ShapeText | null
  /**
   * A callout's pointer: its first point, elbow and tip, in pixels from the box's
   * top left corner, and outside it when the pointer reaches a cell.
   */
  pointer: { ax: number; ay: number; bx: number; by: number; tipX: number; tipY: number } | null
}

export type ChartKind = 'bar' | 'line' | 'area' | 'pie' | 'doughnut' | 'scatter' | 'radar'

export type SheetChart = {
  fromRow: number
  fromColumn: number
  x: number
  y: number
  width: number
  height: number
  kind: ChartKind
  series: number[][]
  /** Numeric x coordinates for each scatter series, aligned with series. */
  xValues?: number[][]
  /** Series names the file caches, empty when unnamed. */
  names: string[]
  /** Category labels the file caches, empty when absent. */
  categories: string[]
  /** Theme accent colours available to the chart, in order. */
  palette?: string[]
  /** One colour per series, from the chart part or the theme palette. */
  colors?: string[]
  /** The chart title the file stores or the fallback title, absent when the chart has none. */
  title?: string
  /** Additional bar, line or area plots in a combined chart. */
  extraPlots?: {
    kind: 'bar' | 'line' | 'area'
    series: number[][]
    names: string[]
    colors: string[]
  }[]
}

export type SheetImage = {
  fromRow: number
  fromColumn: number
  /** Pixels from the top and left of the sheet content. */
  x: number
  y: number
  width: number
  height: number
  /** A data URL, or null when the format cannot be drawn in a browser. */
  src: string | null
  /** The part of the source the file keeps, as fractions, or null for all of it. */
  crop: { left: number; top: number; right: number; bottom: number } | null
  /** File drawing order among pictures and shapes; lower draws first. */
  order?: number
}

export type Workbook = {
  sheets: Sheet[]
  /** Distinct appearances, interned. A sheet of four million cells shares a handful. */
  styles: ResolvedStyle[]
  /** True when the file counts days from 1904, as some Mac workbooks do. */
  date1904: boolean
  /** Zero-based index of the sheet the file marks active, when it names one. */
  activeSheet?: number
  /** True when the workbook carries external references whose values are not updated. */
  hasExternalLinks?: boolean
}

export const cellKey = (row: number, column: number): string => `${row}:${column}`

export const defaultStyles = (): ResolvedStyle[] => [DEFAULT_STYLE]

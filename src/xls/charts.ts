import { LIMITS, overLimit } from '../limits'
import type { Cell, ChartKind, Sheet, SheetChart } from '../model/types'
import { DEFAULT_THEME } from '../xlsx/theme'

export type XlsChartRecord = { id: number; data: Uint8Array }
export type XlsExternSheet = { first: number; last: number }

export type XlsChartRange = {
  sheet: number
  r1: number
  c1: number
  r2: number
  c2: number
}

type RawSeries = {
  name: string
  nameCell?: XlsChartRange
  values?: XlsChartRange
  categories?: XlsChartRange
}

export type XlsChartSource = {
  kind: ChartKind
  series: RawSeries[]
}

export type XlsPendingChart = {
  order: number
  fromRow: number
  fromColumn: number
  x: number
  y: number
  width: number
  height: number
  source: XlsChartSource
}

const SERIES = 0x1003
const SERIES_TEXT = 0x100d
const LINKED_DATA = 0x1051
const BAR_RECORD = 0x1017
const LINE_RECORD = 0x1018
const PIE_RECORD = 0x1019
const AREA_RECORD = 0x101a
const SCATTER_RECORD = 0x101b
const RADAR_RECORD = 0x103e
const RADAR_AREA_RECORD = 0x1040

function u16(data: Uint8Array, at: number): number {
  return (data[at] ?? 0) | ((data[at + 1] ?? 0) << 8)
}

function seriesText(data: Uint8Array): string {
  if (data.length < 4) return ''
  const length = data[2] ?? 0
  const wide = (data[3] ?? 0) & 0x01
  let at = 4
  let text = ''
  for (let index = 0; index < length; index += 1) {
    if (wide) {
      if (at + 1 >= data.length) break
      text += String.fromCharCode(u16(data, at))
      at += 2
    } else {
      if (at >= data.length) break
      text += String.fromCharCode(data[at] ?? 0)
      at += 1
    }
  }
  return text
}

function sheetIndex(
  bookExternSheets: XlsExternSheet[],
  ixti: number,
  currentSheet: number,
): number {
  const entry = bookExternSheets[ixti]
  return entry && Number.isFinite(entry.first) ? entry.first : currentSheet
}

function linkedRange(
  formula: Uint8Array,
  externSheets: XlsExternSheet[],
  currentSheet: number,
): XlsChartRange | null {
  if (formula.length === 0) return null
  const token = formula[0]
  if (token === 0x3b && formula.length >= 11) {
    const at = u16(formula, 1)
    const r1 = u16(formula, 3)
    const r2 = u16(formula, 5)
    const c1 = u16(formula, 7)
    const c2 = u16(formula, 9)
    return {
      sheet: sheetIndex(externSheets, at, currentSheet),
      r1: Math.min(r1, r2),
      r2: Math.max(r1, r2),
      c1: Math.min(c1, c2),
      c2: Math.max(c1, c2),
    }
  }
  if (token === 0x3a && formula.length >= 7) {
    const at = u16(formula, 1)
    const row = u16(formula, 3)
    const column = u16(formula, 5)
    return {
      sheet: sheetIndex(externSheets, at, currentSheet),
      r1: row,
      r2: row,
      c1: column,
      c2: column,
    }
  }
  if (token === 0x25 && formula.length >= 9) {
    const r1 = u16(formula, 1)
    const r2 = u16(formula, 3)
    const c1 = u16(formula, 5)
    const c2 = u16(formula, 7)
    return {
      sheet: currentSheet,
      r1: Math.min(r1, r2),
      r2: Math.max(r1, r2),
      c1: Math.min(c1, c2),
      c2: Math.max(c1, c2),
    }
  }
  return null
}

function readLinked(
  data: Uint8Array,
): { linkType: number; formula: Uint8Array } | null {
  if (data.length < 8) return null
  const linkType = data[0] ?? 0
  const length = u16(data, 6)
  const formula = data.subarray(8, Math.min(data.length, 8 + length))
  return { linkType, formula }
}

/** Read the records of one BIFF8 chart substream into a chart kind and linked series ranges. */
export function readXlsChart(
  records: XlsChartRecord[],
  externSheets: XlsExternSheet[],
  currentSheet: number,
): XlsChartSource | null {
  const series: RawSeries[] = []
  const kinds: ChartKind[] = []
  let current: RawSeries | null = null

  for (const record of records) {
    if (record.id === SERIES) {
      current = { name: '' }
      series.push(current)
      continue
    }
    if (record.id === SERIES_TEXT) {
      if (current) {
        const text = seriesText(record.data)
        if (text) current.name = text
      }
      continue
    }
    if (record.id === LINKED_DATA) {
      if (!current) continue
      const linked = readLinked(record.data)
      if (!linked) continue
      const range = linkedRange(linked.formula, externSheets, currentSheet)
      if (linked.linkType === 0) {
        if (range) current.nameCell = range
      } else if (linked.linkType === 1) {
        if (range) current.values = range
      } else if (linked.linkType === 2) {
        if (range) current.categories = range
      }
      continue
    }
    if (record.id === BAR_RECORD) {
      kinds.push('bar')
      current = null
      continue
    }
    if (record.id === LINE_RECORD) {
      kinds.push('line')
      current = null
      continue
    }
    if (record.id === PIE_RECORD) {
      kinds.push('pie')
      current = null
      continue
    }
    if (record.id === AREA_RECORD) {
      kinds.push('area')
      current = null
      continue
    }
    if (record.id === SCATTER_RECORD) {
      kinds.push('scatter')
      current = null
      continue
    }
    if (record.id === RADAR_RECORD || record.id === RADAR_AREA_RECORD) {
      kinds.push('radar')
      current = null
      continue
    }
  }

  const kind = kinds[0]
  if (!kind) return null
  return { kind, series: series.filter((entry) => entry.values !== undefined) }
}

function rangeCells(
  range: XlsChartRange | undefined,
  sheets: Sheet[],
): { row: number; column: number; cell: Cell }[] {
  if (!range) return []
  const sheet = sheets[range.sheet]
  if (!sheet) return []
  const firstRow = Math.max(0, range.r1)
  const lastRow = Math.min(range.r2, sheet.rowCount - 1)
  const firstColumn = Math.max(0, range.c1)
  const lastColumn = Math.min(range.c2, sheet.columnCount - 1)
  if (firstRow > lastRow || firstColumn > lastColumn) return []

  const found: { row: number; column: number; cell: Cell }[] = []
  for (const [key, cell] of sheet.cells) {
    const [row, column] = key.split(':').map(Number)
    const atRow = row! - 1
    const atColumn = column! - 1
    if (atRow < firstRow || atRow > lastRow) continue
    if (atColumn < firstColumn || atColumn > lastColumn) continue
    if (found.length >= LIMITS.chartPoints) overLimit('chart point', LIMITS.chartPoints)
    found.push({ row: atRow, column: atColumn, cell })
  }
  return found.sort((left, right) => left.row - right.row || left.column - right.column)
}

function rangeNumbers(range: XlsChartRange | undefined, sheets: Sheet[]): number[] {
  const values: number[] = []
  for (const { cell } of rangeCells(range, sheets)) {
    if (typeof cell.value !== 'number') continue
    if (values.length >= LIMITS.chartPoints) overLimit('chart point', LIMITS.chartPoints)
    values.push(cell.value)
  }
  return values
}

function rangeTexts(range: XlsChartRange | undefined, sheets: Sheet[]): string[] {
  const values: string[] = []
  for (const { cell } of rangeCells(range, sheets)) {
    if (cell.display === '') continue
    if (values.length >= LIMITS.chartPoints) overLimit('chart point', LIMITS.chartPoints)
    values.push(cell.display)
  }
  return values
}

/** Resolve chart ranges against every sheet's cells and place each chart in the sheet model. */
export function resolveXlsCharts(pending: XlsPendingChart[], sheets: Sheet[]): SheetChart[] {
  const charts: SheetChart[] = []
  for (const chart of [...pending].sort((left, right) => left.order - right.order)) {
    const series: number[][] = []
    const xValues = chart.source.kind === 'scatter' ? ([] as number[][]) : undefined
    const names: string[] = []
    let categories: string[] = []
    for (const entry of chart.source.series) {
      const values = rangeNumbers(entry.values, sheets)
      if (values.length === 0) continue
      if (series.length >= LIMITS.chartSeries) overLimit('chart series', LIMITS.chartSeries)
      let name = entry.name
      if (!name && entry.nameCell) name = rangeTexts(entry.nameCell, sheets)[0] ?? ''
      if (xValues) {
        const xs = rangeNumbers(entry.categories, sheets)
        const count = Math.min(values.length, xs.length)
        if (count === 0) continue
        series.push(values.slice(0, count))
        xValues.push(xs.slice(0, count))
      } else {
        series.push(values)
      }
      names.push(name)
      if (categories.length === 0 && !xValues && entry.categories) {
        categories = rangeTexts(entry.categories, sheets)
        if (categories.length > LIMITS.chartPoints) overLimit('chart point', LIMITS.chartPoints)
      }
    }
    if (series.length === 0) continue
    charts.push({
      fromRow: chart.fromRow,
      fromColumn: chart.fromColumn,
      x: chart.x,
      y: chart.y,
      width: chart.width,
      height: chart.height,
      kind: chart.source.kind,
      series,
      ...(xValues ? { xValues } : {}),
      names,
      categories,
      palette: DEFAULT_THEME.slice(4, 10),
    })
  }
  return charts
}

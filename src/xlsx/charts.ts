import { LIMITS, overLimit } from '../limits'
import type { Zip } from '../zip/zip'
import { coordinate, offset } from './drawing'
import { DEFAULT_THEME, resolveColor, type ThemeScheme } from './theme'
import { parseXmlDocument } from './xml'

/**
 * A chart is a picture with different contents: the sheet points at a drawing, the
 * drawing holds a frame with a chart relationship, and the chart part carries the
 * values Excel cached beside it. Reading the cache is what avoids a formula evaluator.
 */
export type ChartAnchor = {
  fromRow: number
  fromColumn: number
  fromRowOffset: number
  fromColumnOffset: number
  toRow: number
  toColumn: number
  toRowOffset: number
  toColumnOffset: number
  kind: 'bar' | 'pie' | 'line'
  series: number[][]
  names: string[]
  categories: string[]
  palette: string[]
  colors: string[]
  title?: string
  extraPlots?: {
    kind: 'bar' | 'line'
    series: number[][]
    names: string[]
    colors: string[]
  }[]
}

const DRAWN = new Set(['barChart', 'pieChart', 'lineChart'])

export async function readCharts(
  zip: Zip,
  sheetPart: string,
  theme: ThemeScheme = DEFAULT_THEME,
): Promise<ChartAnchor[]> {
  const sheetRels = await relationshipsOf(zip, sheetPart)
  const drawing = [...sheetRels.values()].find(
    (target) => target.endsWith('.xml') && target.includes('/drawings/'),
  )
  if (!drawing) return []

  const document = parse(await readText(zip, drawing))
  const drawingRels = await relationshipsOf(zip, drawing)
  const frames = [...document.getElementsByTagName('*')].filter(
    (node) => node.localName === 'graphicFrame',
  )
  const charts: ChartAnchor[] = []
  const palette = accentsOf(theme)

  for (const frame of frames) {
    const chart = [...frame.getElementsByTagName('*')].find((node) => node.localName === 'chart')
    const id =
      chart?.getAttribute('r:id') ??
      chart?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
    const part = id ? drawingRels.get(id) : undefined
    if (!part) continue

    const parsed = readChartPart(parse(await readText(zip, part)), theme, palette)
    if (!parsed) continue

    // The corners belong to the anchor around the frame, not to the frame.
    const anchor = frame.parentElement ?? frame
    const from = corner(anchor, 'from')
    const to = corner(anchor, 'to')
    // A one-cell anchor would need its explicit extent, which this does not read.
    if (!from || !to) continue

    charts.push({
      fromRow: from.row,
      fromColumn: from.column,
      fromRowOffset: from.rowOffset,
      fromColumnOffset: from.columnOffset,
      toRow: to.row,
      toColumn: to.column,
      toRowOffset: to.rowOffset,
      toColumnOffset: to.columnOffset,
      kind: parsed.kind,
      series: parsed.series,
      names: parsed.names,
      categories: parsed.categories,
      palette,
      colors: parsed.colors,
      ...(parsed.title ? { title: parsed.title } : {}),
      ...(parsed.extraPlots.length > 0 ? { extraPlots: parsed.extraPlots } : {}),
    })
  }

  return charts
}

type ParsedPlot = {
  kind: 'bar' | 'pie' | 'line'
  series: number[][]
  names: string[]
  categories: string[]
  colors: string[]
}

function readChartPart(
  document: Document,
  theme: ThemeScheme,
  palette: string[],
): {
  kind: 'bar' | 'pie' | 'line'
  series: number[][]
  names: string[]
  categories: string[]
  colors: string[]
  title: string | null
  extraPlots: {
    kind: 'bar' | 'line'
    series: number[][]
    names: string[]
    colors: string[]
  }[]
} | null {
  const chart = [...document.getElementsByTagName('*')].find(
    (node) => node.localName === 'chart',
  )
  const plot = [...document.getElementsByTagName('*')].find(
    (node) => node.localName === 'plotArea',
  )
  if (!plot) return null
  const title = readChartTitle(chart)

  const holders = [...plot.getElementsByTagName('*')].filter((node) => DRAWN.has(node.localName))
  const parsed = holders
    .map((holder) => readPlot(holder, theme, palette))
    .filter((entry): entry is ParsedPlot => entry !== null)
  const primary = parsed[0]
  if (!primary) return null
  const totalSeries = parsed.reduce((sum, entry) => sum + entry.series.length, 0)
  if (totalSeries > LIMITS.chartSeries) overLimit('chart series', LIMITS.chartSeries)
  const categories =
    primary.categories.length > 0
      ? primary.categories
      : (parsed.find((entry) => entry.categories.length > 0)?.categories ?? [])
  const extraPlots = parsed
    .slice(1)
    .filter((entry) => entry.kind !== 'pie')
    .map((entry) => ({
      kind: entry.kind as 'bar' | 'line',
      series: entry.series,
      names: entry.names,
      colors: entry.colors,
    }))

  return {
    kind: primary.kind,
    series: primary.series,
    names: primary.names,
    categories,
    colors: primary.colors,
    title,
    extraPlots,
  }
}

function readPlot(holder: Element, theme: ThemeScheme, palette: string[]): ParsedPlot | null {
  const kind = holder.localName === 'pieChart' ? 'pie' : holder.localName === 'lineChart' ? 'line' : 'bar'
  const series: number[][] = []
  const names: string[] = []
  const colors: string[] = []
  let categories: string[] = []

  for (const entry of [...holder.children].filter((child) => child.localName === 'ser')) {
    // Only the value cache holds values; a numeric category cache is not a series.
    const values = direct(entry, 'val')
      .flatMap((node) => [...node.getElementsByTagName('*')])
      .filter((node) => node.localName === 'numCache' || node.localName === 'numLit')
      .flatMap((cache) => points(cache))
      .map((point) => Number(point.textContent))
      .filter((value) => Number.isFinite(value))
    if (values.length > LIMITS.chartPoints) overLimit('chart point', LIMITS.chartPoints)

    if (values.length > 0) {
      if (series.length >= LIMITS.chartSeries) overLimit('chart series', LIMITS.chartSeries)
      series.push(values)
      colors.push(seriesColor(entry, theme) ?? palette[(series.length - 1) % palette.length])
    }
    names.push(readName(entry))
    if (categories.length === 0) {
      const category = direct(entry, 'cat')[0]
      if (category) categories = readCategories(category)
    }
  }

  return series.length > 0 ? { kind, series, names, categories, colors } : null
}

const FALLBACK_TITLE = 'Chart Title'

function readChartTitle(chart: Element | undefined): string | null {
  if (!chart) return null
  const deleted = direct(chart, 'autoTitleDeleted')[0]?.getAttribute('val')
  if (deleted === '1' || deleted === 'true') return null
  const title = direct(chart, 'title')[0]
  if (!title) return null

  const tx = direct(title, 'tx')[0]
  const value = tx
    ? [...tx.getElementsByTagName('*')]
        .filter((node) => node.localName === 't' || node.localName === 'v')
        .map((node) => node.textContent ?? '')
        .join('')
        .trim()
    : ''
  return value === '' ? FALLBACK_TITLE : value
}

const SCHEME_INDEX: Record<string, number> = {
  dk1: 0,
  lt1: 1,
  dk2: 2,
  lt2: 3,
  accent1: 4,
  accent2: 5,
  accent3: 6,
  accent4: 7,
  accent5: 8,
  accent6: 9,
  hlink: 10,
  folHlink: 11,
}

/** The six workbook accent colours, falling back to the default theme. */
function accentsOf(theme: ThemeScheme): string[] {
  const accents = theme.slice(4, 10).filter((color): color is string => Boolean(color))
  return accents.length > 0 ? accents : DEFAULT_THEME.slice(4, 10)
}

/** A series' own fill or line colour when the chart part names one. */
function seriesColor(entry: Element, theme: ThemeScheme): string | null {
  const properties = direct(entry, 'spPr')[0]
  if (!properties) return null

  const node = [...properties.getElementsByTagName('*')].find(
    (child) => child.localName === 'srgbClr' || child.localName === 'schemeClr',
  )
  if (!node) return null

  if (node.localName === 'srgbClr') {
    return resolveColor({ rgb: node.getAttribute('val') ?? '' }, theme)
  }
  const slot = SCHEME_INDEX[node.getAttribute('val') ?? '']
  return slot === undefined ? null : (theme[slot] ?? null)
}

function direct(node: Element, name: string): Element[] {
  return [...node.children].filter((child) => child.localName === name)
}

function points(cache: Element): Element[] {
  const found = [...cache.getElementsByTagName('*')].filter((node) => node.localName === 'pt')
  if (found.length > LIMITS.chartPoints) overLimit('chart point', LIMITS.chartPoints)
  return found.sort((a, b) => Number(a.getAttribute('idx') ?? 0) - Number(b.getAttribute('idx') ?? 0))
}

function readName(entry: Element): string {
  const tx = direct(entry, 'tx')[0]
  if (!tx) return ''
  const cache = [...tx.getElementsByTagName('*')].find(
    (node) => node.localName === 'strCache' || node.localName === 'strLit',
  )
  const value = cache ? points(cache)[0]?.textContent : direct(tx, 'v')[0]?.textContent
  return value?.trim() ?? ''
}

function readCategories(category: Element): string[] {
  const caches = [...category.getElementsByTagName('*')].filter(
    (node) =>
      node.localName === 'strCache' ||
      node.localName === 'strLit' ||
      node.localName === 'numCache' ||
      node.localName === 'numLit',
  )
  if (caches.length === 0) return []
  return points(caches[0]).map((point) => point.textContent?.trim() ?? '')
}

type Corner = { row: number; column: number; rowOffset: number; columnOffset: number }

function corner(frame: Element, name: string): Corner | null {
  const node = [...frame.children].find((child) => child.localName === name)
  if (!node) return null

  const value = (child: string) =>
    [...node.children].find((candidate) => candidate.localName === child)?.textContent ?? null

  const row = coordinate(value('row'), LIMITS.rows)
  const column = coordinate(value('col'), LIMITS.columns)
  const rowOffset = offset(value('rowOff'))
  const columnOffset = offset(value('colOff'))
  if (row === null || column === null || rowOffset === null || columnOffset === null) return null

  return { row, column, rowOffset, columnOffset }
}

async function relationshipsOf(zip: Zip, part: string): Promise<Map<string, string>> {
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

function resolve(directory: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = `${directory}/${target}`.split('/')
  const out: string[] = []
  for (const part of parts) {
    if (part === '..') out.pop()
    else if (part !== '.') out.push(part)
  }
  return out.join('/')
}

async function readText(zip: Zip, part: string): Promise<string> {
  return new TextDecoder().decode(await zip.read(part))
}

function parse(text: string): Document {
  return parseXmlDocument(text, () => {
    throw new Error('a chart part is not valid XML')
  })
}

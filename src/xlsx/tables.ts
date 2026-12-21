import { LIMITS, overLimit } from '../limits'
import type { SheetTable } from '../model/types'
import type { Zip } from '../zip/zip'
import { elements, parse, readText, relationshipsOf } from './drawing'
import { readFragments, type StyleFragment } from './conditional'
import { resolveColor, tintColor, type Rgba, type ThemeScheme } from './theme'

/**
 * A table is an object, not a range of formatting: it names a style by name, and the
 * colours of that style live in Excel. The workbook does carry a dxf for the header
 * when it customises one. ADR 0007 holds the ceiling: the sixty built-in styles are
 * resolved from the theme accents, and any other style falls back to its header dxf.
 */

type TablePalette = {
  headerFill: string | null
  headerColor: string
  headerBold: boolean
  bandFill: string | null
  bandAltFill: string | null
}

export async function readTables(
  zip: Zip,
  sheetPart: string,
  styles: Document | null,
  theme: ThemeScheme,
): Promise<SheetTable[]> {
  const relationships = await relationshipsOf(zip, sheetPart)
  const parts = [...relationships.values()].filter((target) => target.includes('/tables/'))
  if (parts.length === 0) return []
  if (parts.length > LIMITS.tables) overLimit('table', LIMITS.tables)

  const fragments = readFragments(styles, theme)
  const tableStyles = readTableStyles(styles)
  const defaultTableStyle = readDefaultTableStyle(styles)
  const tables: SheetTable[] = []

  for (const part of parts) {
    if (!zip.entries.has(part)) continue
    const document = parse(await readText(zip, part))
    const table = elements(document, 'table')[0]
    if (!table) continue

    const range = bounds(table.getAttribute('ref') ?? '')
    if (!range) continue

    const style = elements(document, 'tableStyleInfo')[0]
    const styleName = style?.getAttribute('name') || defaultTableStyle
    const styleElements = styleName ? tableStyles.get(styleName) : undefined
    const custom = styleElements !== undefined
    const whole = fragmentOf(styleElements, 'wholeTable', fragments)
    const styleHeader = fragmentOf(styleElements, 'headerRow', fragments)
    const directHeader = mergeFragments(
      fragmentOf(
        new Map([['headerRowDxfId', Number(table.getAttribute('headerRowDxfId') ?? -1)]]),
        'headerRowDxfId',
        fragments,
      ),
      fragmentOf(
        new Map([['headerRowBorderDxfId', Number(table.getAttribute('headerRowBorderDxfId') ?? -1)]]),
        'headerRowBorderDxfId',
        fragments,
      ),
    )
    const header = mergeFragments(mergeFragments(whole, styleHeader), directHeader)
    const data = mergeFragments(
      whole,
      fragments.get(Number(table.getAttribute('dataDxfId') ?? -1)) ?? {},
    )
    const firstStripe = fragmentOf(styleElements, 'firstRowStripe', fragments)
    const secondStripe = fragmentOf(styleElements, 'secondRowStripe', fragments)
    const total = fragmentOf(styleElements, 'totalRow', fragments)
    const stripes = style?.getAttribute('showRowStripes') === '1'
    const builtIn = builtInTableStyle(styleName, theme)
    const fallbackBand = stripes && header.fill ? tintColor(header.fill, 0.4) : null
    const bandFill = stripes
      ? builtIn
        ? builtIn.bandFill
        : custom
          ? (firstStripe.fill ?? null)
          : fallbackBand
      : null
    const bandAltFill = stripes
      ? (builtIn?.bandAltFill ?? (custom ? (secondStripe.fill ?? null) : null))
      : null
    const totalRowCount = Number(table.getAttribute('totalsRowCount') ?? 0)
    const filter = bounds(elements(document, 'autoFilter')[0]?.getAttribute('ref') ?? '')

    tables.push({
      fromRow: range.fromRow,
      fromColumn: range.fromColumn,
      toRow: range.toRow,
      toColumn: range.toColumn,
      headerFill: header.fill ?? builtIn?.headerFill ?? null,
      headerColor: header.color ?? builtIn?.headerColor ?? null,
      headerBold: header.bold ?? builtIn?.headerBold ?? false,
      bandFill,
      bandAltFill,
      banded: stripes,
      headerAlign: header.align ?? null,
      headerValign: header.valign ?? null,
      dataAlign: data.align ?? null,
      dataValign: data.valign ?? null,
      ...(data.fill !== undefined ? { dataFill: data.fill ?? null } : {}),
      ...(data.color !== undefined ? { dataColor: data.color ?? null } : {}),
      ...(data.bold !== undefined ? { dataBold: data.bold ?? null } : {}),
      ...(whole.border ? { tableBorder: whole.border } : {}),
      ...(whole.vertical ? { verticalBorder: whole.vertical } : {}),
      ...(whole.horizontal ? { horizontalBorder: whole.horizontal } : {}),
      ...(header.border ? { headerBorder: header.border } : {}),
      ...(custom && totalRowCount > 0
        ? {
            totalRowCount,
            ...(total.fill !== undefined ? { totalFill: total.fill ?? null } : {}),
            ...(total.color !== undefined ? { totalColor: total.color ?? null } : {}),
            ...(total.bold !== undefined ? { totalBold: total.bold ?? null } : {}),
            ...(total.border ? { totalBorder: total.border } : {}),
          }
        : {}),
      ...(filter
        ? {
            autoFilter: {
              r1: filter.fromRow,
              c1: filter.fromColumn,
              r2: filter.toRow,
              c2: filter.toColumn,
            },
          }
        : {}),
    })
  }

  return tables
}

function readDefaultTableStyle(styles: Document | null): string | undefined {
  if (!styles) return undefined
  return elements(styles, 'tableStyles')[0]?.getAttribute('defaultTableStyle') ?? undefined
}

function readTableStyles(styles: Document | null): Map<string, Map<string, number>> {
  const result = new Map<string, Map<string, number>>()
  if (!styles) return result
  for (const block of [...styles.getElementsByTagName('*')].filter((node) => node.localName === 'tableStyles')) {
    for (const style of [...block.children].filter((node) => node.localName === 'tableStyle')) {
      const name = style.getAttribute('name')
      if (!name) continue
      const elementsByName = new Map<string, number>()
      for (const entry of [...style.children].filter((node) => node.localName === 'tableStyleElement')) {
        const type = entry.getAttribute('type')
        const dxfId = Number(entry.getAttribute('dxfId'))
        if (type && Number.isFinite(dxfId)) elementsByName.set(type, dxfId)
      }
      result.set(name, elementsByName)
    }
  }
  return result
}

function fragmentOf(
  elementsByName: Map<string, number> | undefined,
  name: string,
  fragments: Map<number, StyleFragment>,
): StyleFragment {
  if (!elementsByName) return {}
  const id = elementsByName.get(name)
  return id === undefined ? {} : (fragments.get(id) ?? {})
}

function mergeFragments(base: StyleFragment, extra: StyleFragment): StyleFragment {
  const merged: StyleFragment = { ...base, ...extra }
  if (base.border || extra.border) {
    merged.border = { ...(base.border ?? {}), ...(extra.border ?? {}) }
  }
  return merged
}

/**
 * Resolve one of the sixty built-in table style names from the theme accents. Returns
 * null for a custom style name, which keeps the dxf fallback.
 */
export function builtInTableStyle(name: string | undefined, theme: ThemeScheme): TablePalette | null {
  const match = /^TableStyle(Light|Medium|Dark)(\d+)$/.exec(name ?? '')
  if (!match) return null

  const family = match[1]
  const number = Number(match[2])
  const dark: Rgba = resolveColor({ theme: '1' }, theme) ?? 'rgb(0, 0, 0)'
  const light: Rgba = resolveColor({ theme: '0' }, theme) ?? 'rgb(255, 255, 255)'
  const accent = (index: number): Rgba => {
    if (index <= 0 || index > 6) return dark
    return resolveColor({ theme: String(3 + index) }, theme) ?? dark
  }
  const band = (color: Rgba, amount: number): Rgba => tintColor(color, amount)

  if (family === 'Light') {
    if (number >= 1 && number <= 7) {
      const n = number - 1
      const base = accent(n)
      return {
        headerFill: null,
        headerColor: n === 0 ? dark : band(base, -0.25),
        headerBold: true,
        bandFill: band(base, n === 0 ? 0.85 : 0.8),
        bandAltFill: null,
      }
    }
    if (number >= 8 && number <= 14) {
      return {
        headerFill: accent(number - 8),
        headerColor: light,
        headerBold: true,
        bandFill: null,
        bandAltFill: null,
      }
    }
    if (number >= 15 && number <= 21) {
      const n = number - 15
      return {
        headerFill: null,
        headerColor: dark,
        headerBold: true,
        bandFill: band(accent(n), n === 0 ? 0.85 : 0.8),
        bandAltFill: null,
      }
    }
    return null
  }

  if (family === 'Medium') {
    if (number >= 1 && number <= 7) {
      const n = number - 1
      const base = accent(n)
      return {
        headerFill: base,
        headerColor: light,
        headerBold: true,
        bandFill: band(base, n === 0 ? 0.85 : 0.8),
        bandAltFill: null,
      }
    }
    if (number >= 8 && number <= 14) {
      const n = number - 8
      const base = accent(n)
      return {
        headerFill: base,
        headerColor: light,
        headerBold: true,
        bandFill: band(base, n === 0 ? 0.65 : 0.6),
        bandAltFill: band(base, n === 0 ? 0.85 : 0.8),
      }
    }
    if (number >= 15 && number <= 21) {
      const n = number - 15
      return {
        headerFill: accent(n),
        headerColor: light,
        headerBold: true,
        bandFill: n === 0 ? null : band(dark, 0.85),
        bandAltFill: null,
      }
    }
    if (number >= 22 && number <= 28) {
      const n = number - 22
      const base = accent(n)
      return {
        headerFill: band(base, n === 0 ? 0.85 : 0.8),
        headerColor: dark,
        headerBold: true,
        bandFill: band(base, n === 0 ? 0.65 : 0.6),
        bandAltFill: band(base, n === 0 ? 0.85 : 0.8),
      }
    }
    return null
  }

  if (family === 'Dark') {
    if (number >= 1 && number <= 7) {
      const n = number - 1
      const base = accent(n)
      return {
        headerFill: dark,
        headerColor: light,
        headerBold: true,
        bandFill: n === 0 ? band(dark, 0.25) : band(base, -0.25),
        bandAltFill: n === 0 ? band(dark, 0.45) : base,
      }
    }
    if (number >= 8 && number <= 11) {
      const n = number - 8
      const bands = n === 0 ? dark : accent(2 * n - 1)
      return {
        headerFill: n === 0 ? dark : accent(2 * n),
        headerColor: light,
        headerBold: false,
        bandFill: band(bands, n === 0 ? 0.65 : 0.6),
        bandAltFill: band(bands, n === 0 ? 0.85 : 0.8),
      }
    }
    return null
  }

  return null
}

/** `A11:G155` or `A1` into one-based corners. */
function bounds(ref: string): { fromRow: number; fromColumn: number; toRow: number; toColumn: number } | null {
  const match = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(ref.toUpperCase())
  if (!match) return null

  return {
    fromColumn: columnOf(match[1]),
    fromRow: Number(match[2]),
    toColumn: columnOf(match[3] ?? match[1]),
    toRow: Number(match[4] ?? match[2]),
  }
}

function columnOf(letters: string): number {
  let value = 0
  for (const letter of letters) value = value * 26 + (letter.charCodeAt(0) - 64)
  return value
}

import {
  DEFAULT_COLOR,
  DEFAULT_STYLE,
  type BorderSide,
  type ResolvedStyle,
} from '../model/style'
import { readIndexedPalette, resolveColor, type IndexedPalette, type ThemeScheme } from './theme'
import { builtinFormat } from '../number/format'
import type { FontSpec } from '../model/metrics'

export type { ResolvedStyle } from '../model/style'

export type Styles = {
  /** Resolved appearances, interned. Index 0 is always the default. */
  list: ResolvedStyle[]
  /** A cell's `s` attribute, which indexes the file's cell formats, into `list`. */
  forCell(s: number): number
  /** The workbook's own font, which its column widths are counted in. */
  defaultFont: FontSpec | null
}

export const NO_STYLES: Styles = {
  list: [DEFAULT_STYLE],
  forCell: () => 0,
  defaultFont: null,
}

const BORDER_WIDTH: Record<string, number> = {
  thin: 1,
  hair: 1,
  dotted: 1,
  dashed: 1,
  dashDot: 1,
  dashDotDot: 1,
  slantDashDot: 1,
  medium: 2,
  mediumDashed: 2,
  mediumDashDot: 2,
  mediumDashDotDot: 2,
  thick: 3,
  double: 3,
}

/** The line style the format names, or none for a solid rule. */
const BORDER_DASH: Record<string, BorderSide['dash']> = {
  dashed: 'dashed',
  mediumDashed: 'dashed',
  dashDot: 'dashed',
  dashDotDot: 'dashed',
  mediumDashDot: 'dashed',
  mediumDashDotDot: 'dashed',
  slantDashDot: 'dashed',
  dotted: 'dotted',
  double: 'double',
}

/**
 * `styles.xml` into resolved appearances. A part that cannot be read returns the
 * default appearance rather than throwing: appearance is not data, so losing it
 * is recoverable where refusing the workbook is not.
 */
export function readStyles(document: Document | null, theme: ThemeScheme): Styles {
  if (!document) return NO_STYLES

  try {
    return build(document, theme)
  } catch {
    return NO_STYLES
  }
}

function build(document: Document, theme: ThemeScheme): Styles {
  const indexed = readIndexedPalette(document)
  const formats = new Map<number, string>()
  for (const node of descendants(document, 'numFmt')) {
    const id = Number(node.getAttribute('numFmtId'))
    const code = node.getAttribute('formatCode')
    if (Number.isFinite(id) && code) formats.set(id, code)
  }

  const fonts = childrenOf(document, 'fonts', 'font').map((font) => {
    const size = Number(child(font, 'sz')?.getAttribute('val') ?? 11)
    return {
      bold: isSet(font, 'b'),
      italic: isSet(font, 'i'),
      underline: isSet(font, 'u'),
      strike: isSet(font, 'strike'),
      size: Number.isFinite(size) && size > 0 ? size : 11,
      family: child(font, 'name')?.getAttribute('val') || null,
      color: resolveColor(colorSpec(child(font, 'color')), theme, indexed) ?? DEFAULT_COLOR,
    }
  })

  const fills = childrenOf(document, 'fills', 'fill').map((fill) => {
    const pattern = child(fill, 'patternFill')
    if (!pattern) return null
    const type = pattern.getAttribute('patternType')
    if (!type || type === 'none' || type === 'gray125') return null
    if (type === 'solid') {
      return resolveColor(colorSpec(child(pattern, 'fgColor')), theme, indexed)
    }
    // shortcut: non-solid patterns draw as flat colour, upgrade when the grid renders pattern tiles
    return (
      resolveColor(colorSpec(child(pattern, 'fgColor')), theme, indexed) ??
      'rgb(192, 192, 192)'
    )
  })

  const borders = childrenOf(document, 'borders', 'border').map((border) =>
    readBorderSides(border, theme, indexed),
  )

  const list: ResolvedStyle[] = [DEFAULT_STYLE]
  const interned = new Map<string, number>([[JSON.stringify(DEFAULT_STYLE), 0]])
  const perCell: number[] = []

  for (const xf of childrenOf(document, 'cellXfs', 'xf')) {
    const font = fonts[Number(xf.getAttribute('fontId'))] ?? fonts[0]
    const fill = fills[Number(xf.getAttribute('fillId'))] ?? null
    const border = borders[Number(xf.getAttribute('borderId'))] ?? {}
    const formatId = Number(xf.getAttribute('numFmtId') ?? 0)
    const alignment = child(xf, 'alignment')

    const resolved: ResolvedStyle = {
      bold: font?.bold ?? false,
      italic: font?.italic ?? false,
      underline: font?.underline ?? false,
      strike: font?.strike ?? false,
      size: font?.size ?? 11,
      family: font?.family ?? null,
      color: font?.color ?? DEFAULT_COLOR,
      fill,
      align: horizontal(alignment?.getAttribute('horizontal')),
      valign: vertical(alignment?.getAttribute('vertical')),
      rotation: angle(alignment?.getAttribute('textRotation')),
      wrap: isOn(alignment?.getAttribute('wrapText')),
      numFmt: formats.get(formatId) ?? builtinFormat(formatId),
      border,
    }

    const key = JSON.stringify(resolved)
    let index = interned.get(key)
    if (index === undefined) {
      index = list.length
      list.push(resolved)
      interned.set(key, index)
    }
    perCell.push(index)
  }

  return {
    list,
    forCell: (s: number) => perCell[s] ?? 0,
    defaultFont: fonts[0] ? { family: fonts[0].family, size: fonts[0].size } : null,
  }
}

/** One named edge of a cell-style or dxf `<border>` element. */
export function readBorderLine(
  border: Element | null,
  name: string,
  theme: ThemeScheme,
  indexed?: IndexedPalette | null,
): BorderSide | undefined {
  if (!border) return undefined
  const node = child(border, name)
  const style = node?.getAttribute('style')
  if (!node || !style) return undefined
  const color = resolveColor(colorSpec(child(node, 'color')), theme, indexed) ?? DEFAULT_COLOR
  const dash = BORDER_DASH[style]
  return { color, width: BORDER_WIDTH[style] ?? 1, ...(dash ? { dash } : {}) }
}

/** The four sides of a cell-style or dxf `<border>` element. */
export function readBorderSides(
  border: Element | null,
  theme: ThemeScheme,
  indexed?: IndexedPalette | null,
): ResolvedStyle['border'] {
  return {
    top: readBorderLine(border, 'top', theme, indexed),
    right: readBorderLine(border, 'right', theme, indexed),
    bottom: readBorderLine(border, 'bottom', theme, indexed),
    left: readBorderLine(border, 'left', theme, indexed),
  }
}

/**
 * `textRotation` counts counter-clockwise from 0 to 90, then clockwise from 91 to 180,
 * which is the same turn the other way round. 255 is stacked text, which is not drawn.
 */
function angle(value: string | null | undefined): number {
  const raw = Number(value ?? 0)
  if (!Number.isFinite(raw)) return 0
  if (raw > 0 && raw <= 90) return raw
  if (raw > 90 && raw <= 180) return -(raw - 90)
  return 0
}

function horizontal(value: string | null | undefined): ResolvedStyle['align'] {  if (value === 'left' || value === 'center' || value === 'right') return value
  return null
}

function vertical(value: string | null | undefined): ResolvedStyle['valign'] {
  if (value === 'top') return 'top'
  if (value === 'center') return 'middle'
  if (value === 'bottom') return 'bottom'
  return null
}

function isOn(value: string | null | undefined): boolean {
  return value === '1' || value === 'true'
}

function colorSpec(node: Element | null): Parameters<typeof resolveColor>[0] {
  if (!node) return undefined
  return {
    rgb: node.getAttribute('rgb') ?? undefined,
    theme: node.getAttribute('theme') ?? undefined,
    indexed: node.getAttribute('indexed') ?? undefined,
    tint: node.getAttribute('tint') ?? undefined,
  }
}

/** A bare `<b/>` means bold; `<b val="0"/>` means not. */
function isSet(node: Element, name: string): boolean {
  const childNode = child(node, name)
  if (!childNode) return false
  const value = childNode.getAttribute('val')
  return value === null || isOn(value)
}

function child(node: Element, name: string): Element | null {
  for (const candidate of node.children) if (candidate.localName === name) return candidate
  return null
}

function childrenOf(document: Document, container: string, name: string): Element[] {
  const parent = [...document.getElementsByTagName('*')].find(
    (node) => node.localName === container,
  )
  if (!parent) return []
  return [...parent.children].filter((node) => node.localName === name)
}

function descendants(document: Document, name: string): Element[] {
  return [...document.getElementsByTagName('*')].filter((node) => node.localName === name)
}

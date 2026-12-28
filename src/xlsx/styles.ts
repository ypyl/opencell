import {
  DEFAULT_COLOR,
  DEFAULT_STYLE,
  type BorderSide,
  type CellGradient,
  type GradientStop,
  type HorizontalAlign,
  type Rgba,
  type ResolvedStyle,
  type UnderlineStyle,
  type VerticalAlign,
} from '../model/style'
import {
  patternFromXmlType,
  resolvePatternFill,
  type ResolvedFill,
} from '../model/pattern'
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
export function readStyles(
  document: Document | null,
  theme: ThemeScheme,
  themeFonts?: { major: string | null; minor: string | null } | null,
): Styles {
  if (!document) return NO_STYLES

  try {
    return build(document, theme, themeFonts)
  } catch {
    return NO_STYLES
  }
}

function build(document: Document, theme: ThemeScheme, themeFonts?: { major: string | null; minor: string | null } | null): Styles {
  const indexed = readIndexedPalette(document)
  const formats = new Map<number, string>()
  for (const node of descendants(document, 'numFmt')) {
    const id = Number(node.getAttribute('numFmtId'))
    const code = node.getAttribute('formatCode')
    if (Number.isFinite(id) && code) formats.set(id, code)
  }

  const fonts = childrenOf(document, 'fonts', 'font').map((font) => {
    const size = Number(child(font, 'sz')?.getAttribute('val') ?? 11)
    const underlineStyle = readUnderlineStyle(font)
    const scheme = child(font, 'scheme')?.getAttribute('val')
    const explicitFamily = child(font, 'name')?.getAttribute('val') || null
    const family =
      explicitFamily ??
      (scheme === 'minor' && themeFonts?.minor
        ? themeFonts.minor
        : scheme === 'major' && themeFonts?.major
          ? themeFonts.major
          : scheme === 'minor'
            ? 'Calibri'
            : scheme === 'major'
              ? 'Cambria'
              : null)
    return {
      bold: isSet(font, 'b'),
      italic: isSet(font, 'i'),
      underline: underlineStyle !== null,
      underlineStyle: underlineStyle ?? undefined,
      strike: isSet(font, 'strike'),
      size: Number.isFinite(size) && size > 0 ? size : 11,
      family,
      color: resolveColor(colorSpec(child(font, 'color')), theme, indexed) ?? DEFAULT_COLOR,
    }
  })

  const fills: (ResolvedFill | null)[] = childrenOf(document, 'fills', 'fill').map((fill) => {
    const pattern = child(fill, 'patternFill')
    if (pattern) return readPatternFill(pattern, theme, indexed)
    const gradient = child(fill, 'gradientFill')
    if (gradient) return readGradientFill(gradient, theme, indexed)
    const color =
      resolveColor(colorSpec(child(fill, 'fgColor')), theme, indexed) ??
      resolveColor(colorSpec(child(fill, 'bgColor')), theme, indexed)
    return color ? { fill: color } : null
  })

  const borders = childrenOf(document, 'borders', 'border').map((border) =>
    readBorderSides(border, theme, indexed),
  )

  const styleXfs = childrenOf(document, 'cellStyleXfs', 'xf').map((xf) =>
    resolveXf(xf, fonts, fills, borders, formats, null),
  )

  const list: ResolvedStyle[] = [DEFAULT_STYLE]
  const interned = new Map<string, number>([[JSON.stringify(DEFAULT_STYLE), 0]])
  const perCell: number[] = []

  for (const xf of childrenOf(document, 'cellXfs', 'xf')) {
    const parentIndex = Number(xf.getAttribute('xfId') ?? -1)
    const parent = Number.isInteger(parentIndex) ? (styleXfs[parentIndex] ?? null) : null
    const resolved = resolveXf(xf, fonts, fills, borders, formats, parent)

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

type FontDef = {
  bold: boolean
  italic: boolean
  underline: boolean
  underlineStyle?: UnderlineStyle
  strike: boolean
  size: number
  family: string | null
  color: Rgba
}

function resolveXf(
  xf: Element,
  fonts: FontDef[],
  fills: (ResolvedFill | null)[],
  borders: ResolvedStyle['border'][],
  formats: Map<number, string>,
  parent: ResolvedStyle | null,
): ResolvedStyle {
  const attr = (name: string) => xf.getAttribute(name)
  const apply = (name: string) => attr(name) !== '0'
  const fontId = Number(attr('fontId') ?? 0)
  const fillId = Number(attr('fillId') ?? 0)
  const borderId = Number(attr('borderId') ?? 0)
  const formatId = Number(attr('numFmtId') ?? 0)
  const font = apply('applyFont') ? fonts[fontId] ?? fonts[0] : undefined
  const fill = apply('applyFill') ? fills[fillId] ?? null : undefined
  const border = apply('applyBorder') ? borders[borderId] ?? {} : undefined
  const alignment = child(xf, 'alignment')
  const useAlignment = apply('applyAlignment') && alignment !== null
  const base = parent ?? DEFAULT_STYLE
  return {
    bold: font?.bold ?? base.bold,
    italic: font?.italic ?? base.italic,
    underline: font?.underline ?? base.underline,
    ...(font?.underlineStyle ?? base.underlineStyle
      ? { underlineStyle: font?.underlineStyle ?? base.underlineStyle }
      : {}),
    strike: font?.strike ?? base.strike,
    size: font?.size ?? base.size,
    family: font?.family ?? base.family,
    color: font?.color ?? base.color,
    fill: fill === undefined ? base.fill : fill?.fill ?? null,
    ...(fill?.fillPattern
      ? { fillPattern: fill.fillPattern }
      : fill === undefined && base.fillPattern
        ? { fillPattern: base.fillPattern }
        : {}),
    ...(fill?.fillGradient
      ? { fillGradient: fill.fillGradient }
      : fill === undefined && base.fillGradient
        ? { fillGradient: base.fillGradient }
        : {}),
    align: useAlignment ? horizontal(alignment.getAttribute('horizontal')) : base.align,
    valign: useAlignment ? vertical(alignment.getAttribute('vertical')) : base.valign,
    ...(useAlignment && indentOf(alignment) !== undefined
      ? { indent: indentOf(alignment) }
      : base.indent !== undefined
        ? { indent: base.indent }
        : {}),
    ...(useAlignment && isOn(alignment.getAttribute('shrinkToFit'))
      ? { shrink: true }
      : base.shrink
        ? { shrink: true }
        : {}),
    rotation: useAlignment ? angle(alignment.getAttribute('textRotation')) : base.rotation,
    wrap: useAlignment ? isOn(alignment.getAttribute('wrapText')) : base.wrap,
    numFmt: apply('applyNumberFormat')
      ? (formats.get(formatId) ?? builtinFormat(formatId))
      : base.numFmt,
    border: border === undefined ? base.border : border,
  }
}

/** The underline style a font names, or null when it draws none. */
export function readUnderlineStyle(font: Element): UnderlineStyle | null {
  const node = child(font, 'u')
  if (!node) return null
  const value = node.getAttribute('val')
  if (value === null) return 'single'
  if (value === 'none' || value === '0' || value === 'false') return null
  if (value === 'double') return 'double'
  if (value === 'singleAccounting') return 'singleAccounting'
  if (value === 'doubleAccounting') return 'doubleAccounting'
  if (value === 'single' || value === '1' || value === 'true') return 'single'
  return null
}

/** Read a cell gradient fill, keeping stops in position order. */
export function readGradientFill(
  gradient: Element,
  theme: ThemeScheme,
  indexed?: IndexedPalette | null,
): ResolvedFill | null {
  const degree = Number(gradient.getAttribute('degree') ?? 0)
  const kind = gradient.getAttribute('type') === 'path' ? 'path' : 'linear'
  const stops: GradientStop[] = []
  for (const stop of [...gradient.children].filter((node) => node.localName === 'stop')) {
    const position = Number(stop.getAttribute('position') ?? stops.length)
    const color = resolveColor(colorSpec(child(stop, 'color')), theme, indexed)
    if (!color || !Number.isFinite(position)) continue
    stops.push({ position: Math.min(1, Math.max(0, position)), color })
  }
  if (stops.length === 0) return { fill: null }
  stops.sort((left, right) => left.position - right.position)
  const fillGradient: CellGradient = {
    kind,
    ...(kind === 'linear' && Number.isFinite(degree) ? { degree } : {}),
    stops,
  }
  return { fill: stops[0]!.color, fillGradient }
}

/** Reads one modern `<patternFill>` element, keeping unknown patterns as a flat fallback colour. */
export function readPatternFill(
  pattern: Element,
  theme: ThemeScheme,
  indexed?: IndexedPalette | null,
): ResolvedFill | null {
  const type = pattern.getAttribute('patternType')
  if (!type) {
    const color =
      resolveColor(colorSpec(child(pattern, 'fgColor')), theme, indexed) ??
      resolveColor(colorSpec(child(pattern, 'bgColor')), theme, indexed)
    return color ? { fill: color } : null
  }
  const foreground = resolveColor(colorSpec(child(pattern, 'fgColor')), theme, indexed)
  const background = resolveColor(colorSpec(child(pattern, 'bgColor')), theme, indexed)
  if (type === 'none') return resolvePatternFill('none', foreground, background)
  if (type === 'solid') return resolvePatternFill('solid', foreground, background)
  const kind = patternFromXmlType(type)
  return resolvePatternFill(kind ?? 'unknown', foreground, background)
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
  const lines = readBorderLine(border, 'diagonal', theme, indexed)
  const up = border?.getAttribute('diagonalUp') === '1' || border?.getAttribute('diagonalUp') === 'true'
  const down = border?.getAttribute('diagonalDown') === '1' || border?.getAttribute('diagonalDown') === 'true'
  return {
    top: readBorderLine(border, 'top', theme, indexed),
    right: readBorderLine(border, 'right', theme, indexed),
    bottom: readBorderLine(border, 'bottom', theme, indexed),
    left: readBorderLine(border, 'left', theme, indexed),
    ...(lines && up ? { diagonalUp: lines } : {}),
    ...(lines && down ? { diagonalDown: lines } : {}),
  }
}

/**
 * `textRotation` counts counter-clockwise from 0 to 90, then clockwise from 91 to 180,
 * which is the same turn the other way round. 255 is stacked text, which is not drawn.
 */
function angle(value: string | null | undefined): number {
  const raw = Number(value ?? 0)
  if (!Number.isFinite(raw)) return 0
  if (raw === 255) return 255
  if (raw > 0 && raw <= 90) return raw
  if (raw > 90 && raw <= 180) return -(raw - 90)
  return 0
}

function horizontal(value: string | null | undefined): HorizontalAlign | null {
  if (value === 'left' || value === 'center' || value === 'right' || value === 'justify' || value === 'distributed' || value === 'fill' || value === 'centerContinuous') return value
  return null
}

function vertical(value: string | null | undefined): VerticalAlign | null {
  if (value === 'top') return 'top'
  if (value === 'center') return 'middle'
  if (value === 'bottom') return 'bottom'
  if (value === 'justify' || value === 'distributed') return value
  return null
}

function indentOf(alignment: Element): number | undefined {
  const value = Number(alignment.getAttribute('indent') ?? 0)
  return Number.isFinite(value) && value > 0 ? Math.min(250, Math.floor(value)) : undefined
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

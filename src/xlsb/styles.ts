import { notAWorkbook } from '../limits'
import { builtinFormat } from '../number/format'
import {
  DEFAULT_COLOR,
  DEFAULT_STYLE,
  type BorderSide,
  type ResolvedStyle,
} from '../model/style'
import type { FontSpec } from '../model/metrics'
import { resolveBinaryPatternFill, type ResolvedFill } from '../model/pattern'
import type { Rgba, ThemeScheme } from '../xlsx/theme'
import type { Styles } from '../xlsx/styles'
import type { StyleFragment } from '../xlsx/conditional'
import {
  borderDash,
  borderWidth,
  horizontalAlignment,
  readBinaryColor,
  readXlsbDxf,
  verticalAlignment,
} from './fragments'
import { BiffRecordCursor } from './record'
import { BinaryReader } from './reader'

const MAX_STYLES = 65_536

const BEGIN_FONTS = 0x0263
const END_FONTS = 0x0264
const BEGIN_FILLS = 0x025b
const END_FILLS = 0x025c
const BEGIN_BORDERS = 0x0265
const END_BORDERS = 0x0266
const BEGIN_FMTS = 0x0267
const END_FMTS = 0x0268
const BEGIN_CELL_XFS = 0x0269
const END_CELL_XFS = 0x026a
const BEGIN_CELL_STYLE_XFS = 0x0272
const END_CELL_STYLE_XFS = 0x0273
const BEGIN_DXFS = 0x01f9
const END_DXFS = 0x01fa
const DXF = 0x01fb
const BEGIN_TABLE_STYLES = 0x01fc
const END_TABLE_STYLES = 0x01fd
const BEGIN_TABLE_STYLE = 0x01fe
const END_TABLE_STYLE = 0x01ff
const TABLE_STYLE_ELEMENT = 0x0200
const FMT = 0x002c
const FONT = 0x002b
const FILL = 0x002d
const BORDER = 0x002e
const XF = 0x002f

export type RunFont = {
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  size: number
  family: string | null
  color: Rgba
}

/** Binary styles also keep the font table, which rich-text runs index into. */
export type XlsbStyles = Styles & {
  fonts: RunFont[]
  fragments: Map<number, StyleFragment>
  tableStyles: Map<string, Map<string, number>>
  defaultTableStyle: string | null
}

type FontDef = RunFont

type XfDef = {
  parent: number
  fmt: number
  font: number
  fill: number
  border: number
  rot: number
  align: ResolvedStyle['align']
  valign: ResolvedStyle['valign']
  wrap: boolean
}

export const NO_STYLES: XlsbStyles = {
  list: [DEFAULT_STYLE],
  forCell: () => 0,
  defaultFont: null,
  fonts: [],
  fragments: new Map(),
  tableStyles: new Map(),
  defaultTableStyle: null,
}

export function readXlsbStyles(bytes: Uint8Array, theme: ThemeScheme): XlsbStyles {
  try {
    return buildStyles(bytes, theme)
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') throw cause
    return NO_STYLES
  }
}

function buildStyles(bytes: Uint8Array, theme: ThemeScheme): XlsbStyles {
  const cursor = new BiffRecordCursor(bytes)
  const formats = new Map<number, string>()
  const fonts: FontDef[] = []
  const fills: (ResolvedFill | null)[] = []
  const borders: ResolvedStyle['border'][] = []
  const cellXfs: XfDef[] = []
  const fragments = new Map<number, StyleFragment>()
  const tableStyles = new Map<string, Map<string, number>>()
  let defaultTableStyle: string | null = null
  let inTableStyles = false
  let currentTableStyle: Map<string, number> | null = null
  let inCellXfs = false
  let inStyleXfs = false
  let inDxfs = false

  for (let record = cursor.next(); record; record = cursor.next()) {
    const { id, data } = record
    switch (id) {
      case BEGIN_FMTS:
      case END_FMTS:
      case BEGIN_FONTS:
      case END_FONTS:
      case BEGIN_FILLS:
      case END_FILLS:
      case BEGIN_BORDERS:
      case END_BORDERS:
        break
      case BEGIN_DXFS:
        inDxfs = true
        break
      case END_DXFS:
        inDxfs = false
        break
      case DXF: {
        if (!inDxfs) break
        if (fragments.size >= MAX_STYLES) notAWorkbook('it has too many differential formats')
        let fragment: StyleFragment
        try {
          fragment = readXlsbDxf(data, theme)
        } catch {
          fragment = {}
        }
        fragments.set(fragments.size, fragment)
        break
      }
      case BEGIN_TABLE_STYLES: {
        inTableStyles = true
        const reader = new BinaryReader(data)
        reader.u32() // custom style count
        defaultTableStyle = reader.nullableWideString() || null
        break
      }
      case END_TABLE_STYLES:
        inTableStyles = false
        currentTableStyle = null
        break
      case BEGIN_TABLE_STYLE: {
        if (!inTableStyles) break
        const reader = new BinaryReader(data)
        reader.u16() // style flags
        reader.u32() // element count
        const name = reader.nullableWideString()
        currentTableStyle = name ? new Map() : null
        if (name && currentTableStyle) tableStyles.set(name, currentTableStyle)
        break
      }
      case END_TABLE_STYLE:
        currentTableStyle = null
        break
      case TABLE_STYLE_ELEMENT: {
        if (!currentTableStyle) break
        const reader = new BinaryReader(data)
        const type = reader.u32()
        reader.u32() // stripe size
        const dxfId = reader.u32()
        const name = tableStyleElementName(type)
        if (name) currentTableStyle.set(name, dxfId)
        break
      }
      case BEGIN_CELL_STYLE_XFS:
        inStyleXfs = true
        break
      case END_CELL_STYLE_XFS:
        inStyleXfs = false
        break
      case BEGIN_CELL_XFS:
        inCellXfs = true
        break
      case END_CELL_XFS:
        inCellXfs = false
        break
      case FMT: {
        if (formats.size >= MAX_STYLES) notAWorkbook('it has too many number formats')
        const reader = new BinaryReader(data)
        const idNum = reader.u16()
        const code = reader.wideString()
        formats.set(idNum, code)
        break
      }
      case FONT:
        if (fonts.length >= MAX_STYLES) notAWorkbook('it has too many fonts')
        fonts.push(readFont(data, theme))
        break
      case FILL:
        if (fills.length >= MAX_STYLES) notAWorkbook('it has too many fills')
        fills.push(readFill(data, theme))
        break
      case BORDER:
        if (borders.length >= MAX_STYLES) notAWorkbook('it has too many borders')
        borders.push(readBorder(data, theme))
        break
      case XF:
        if (inCellXfs && cellXfs.length >= MAX_STYLES) {
          notAWorkbook('it has too many cell formats')
        }
        if (inCellXfs) cellXfs.push(readXf(data))
        else if (inStyleXfs) readXf(data)
        break
      default:
        break
    }
  }

  const list = cellXfs.map((xf) => resolveStyle(xf, fonts, fills, borders, formats))
  const styles = list.length > 0 ? list : [DEFAULT_STYLE]
  const firstFont = fonts[0]
  const defaultFont: FontSpec | null = firstFont
    ? { family: firstFont.family, size: firstFont.size }
    : null

  return {
    list: styles,
    forCell: (style: number) =>
      Number.isInteger(style) && style >= 0 && style < styles.length ? style : 0,
    defaultFont,
    fonts,
    fragments,
    tableStyles,
    defaultTableStyle,
  }
}

function tableStyleElementName(type: number): string | null {
  if (type === 0) return 'wholeTable'
  if (type === 1) return 'headerRow'
  if (type === 2) return 'totalRow'
  if (type === 5) return 'firstRowStripe'
  if (type === 6) return 'secondRowStripe'
  return null
}

function readFont(data: Uint8Array, theme: ThemeScheme): FontDef {
  const reader = new BinaryReader(data)
  const height = reader.u16()
  const flags = reader.u16()
  const weight = reader.u16()
  reader.u16() // superscript / subscript
  const underline = reader.u8()
  reader.u8() // family
  reader.u8() // charset
  reader.u8() // reserved
  const color = readBinaryColor(data, 12, theme) ?? DEFAULT_COLOR
  reader.seek(21)
  const family = reader.wideString() || null
  return {
    bold: (flags & 0x01) !== 0 || weight >= 700,
    italic: (flags & 0x02) !== 0,
    underline: underline !== 0,
    strike: (flags & 0x08) !== 0,
    size: height > 0 ? height / 20 : 11,
    family,
    color: color ?? DEFAULT_COLOR,
  }
}

function readFill(data: Uint8Array, theme: ThemeScheme): ResolvedFill | null {
  if (data.length < 4) return null
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const pattern = view.getUint32(0, true)
  if (pattern === 0 || pattern === 0x28) return null
  const foreground = readBinaryColor(data, 4, theme)
  const background = data.length >= 20 ? readBinaryColor(data, 12, theme) : null
  return resolveBinaryPatternFill(pattern, foreground, background)
}

function readBorder(data: Uint8Array, theme: ThemeScheme): ResolvedStyle['border'] {
  if (data.length < 51) return {}
  const side = (offset: number): BorderSide | undefined => {
    const style = data[offset] ?? 0
    if (style === 0) return undefined
    const color = readBinaryColor(data, offset + 2, theme) ?? DEFAULT_COLOR
    return { color, width: borderWidth(style), ...(borderDash(style) ? { dash: borderDash(style) } : {}) }
  }
  return {
    top: side(1),
    bottom: side(11),
    left: side(21),
    right: side(31),
  }
}

function readXf(data: Uint8Array): XfDef {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const u16 = (offset: number) => (offset + 2 <= data.length ? view.getUint16(offset, true) : 0)
  const byte = (offset: number) => data[offset] ?? 0
  const alignment = byte(12)
  return {
    parent: u16(0),
    fmt: u16(2),
    font: u16(4),
    fill: u16(6),
    border: u16(8),
    rot: rotationOf(byte(10)),
    align: horizontalAlignment(alignment & 0x07),
    valign: verticalAlignment((alignment >> 3) & 0x07),
    wrap: (alignment & 0x40) !== 0,
  }
}

function rotationOf(value: number): number {
  if (value > 0 && value <= 90) return value
  if (value > 90 && value <= 180) return -(value - 90)
  return 0
}

function resolveStyle(
  xf: XfDef,
  fonts: FontDef[],
  fills: (ResolvedFill | null)[],
  borders: ResolvedStyle['border'][],
  formats: Map<number, string>,
): ResolvedStyle {
  const font = fonts[xf.font] ?? fonts[0]
  const fill = fills[xf.fill] ?? null
  const border = borders[xf.border] ?? {}
  return {
    bold: font?.bold ?? false,
    italic: font?.italic ?? false,
    underline: font?.underline ?? false,
    strike: font?.strike ?? false,
    size: font?.size ?? 11,
    family: font?.family ?? null,
    color: font?.color ?? DEFAULT_COLOR,
    fill: fill?.fill ?? null,
    ...(fill?.fillPattern ? { fillPattern: fill.fillPattern } : {}),
    align: xf.align,
    valign: xf.valign,
    rotation: xf.rot,
    wrap: xf.wrap,
    numFmt: formats.get(xf.fmt) ?? builtinFormat(xf.fmt),
    border,
  }
}

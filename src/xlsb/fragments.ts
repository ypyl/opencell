import {
  DEFAULT_COLOR,
  type BorderSide,
  type Rgba,
  type ResolvedStyle,
} from '../model/style'
import type { StyleFragment } from '../xlsx/conditional'
import { resolveBinaryPatternFill } from '../model/pattern'
import { resolveColor, tintColor, type ThemeScheme } from '../xlsx/theme'
import { BinaryReader } from './reader'

/** A colour record shared by binary styles, cell formats and colour scales. */
export function readBinaryColor(
  data: Uint8Array,
  offset: number,
  theme: ThemeScheme,
): Rgba | null {
  if (data.length < offset + 8) return null
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const first = data[offset] ?? 0
  const type = first >>> 1
  const index = data[offset + 1] ?? 0
  const rawTint = view.getInt16(offset + 2, true)
  if (type === 0 || type === 4) return null
  const tint = rawTint === 0 ? 0 : rawTint > 0 ? rawTint / 32767 : rawTint / 32768
  if (type === 1) {
    const base = resolveColor({ indexed: String(index) }, theme)
    return base && tint !== 0 ? tintColor(base, tint) : base
  }
  if (type === 2) {
    return `rgb(${data[offset + 4] ?? 0}, ${data[offset + 5] ?? 0}, ${data[offset + 6] ?? 0})`
  }
  if (type === 3) {
    const base = resolveColor({ theme: String(index) }, theme)
    if (!base) return null
    return tint === 0 ? base : tintColor(base, tint)
  }
  return null
}

export function borderWidth(style: number): number {
  if (style === 2 || style === 8 || style === 10 || style === 12 || style === 13) return 2
  if (style === 5 || style === 6) return 3
  return 1
}

export function borderDash(style: number): BorderSide['dash'] | undefined {
  if (style === 6) return 'double'
  if (style === 4) return 'dotted'
  if (style === 3 || style === 8 || style === 9 || style === 10 || style === 11 || style === 12 || style === 13) {
    return 'dashed'
  }
  return undefined
}

export function horizontalAlignment(bits: number): ResolvedStyle['align'] {
  if (bits === 1) return 'left'
  if (bits === 2) return 'center'
  if (bits === 3) return 'right'
  return null
}

export function verticalAlignment(bits: number): ResolvedStyle['valign'] {
  if (bits === 0) return 'top'
  if (bits === 1) return 'middle'
  if (bits === 2) return 'bottom'
  return null
}

/** Resolve one `BrtDXF` record into the style fragment shared with XML rules. */
export function readXlsbDxf(data: Uint8Array, theme: ThemeScheme): StyleFragment {
  const reader = new BinaryReader(data)
  reader.u16() // flags
  reader.u16() // XFProps reserved
  const count = reader.u16()
  const style: StyleFragment = {}
  let fillPattern: number | null = null
  let foreground: Rgba | null = null
  let background: Rgba | null = null

  for (let index = 0; index < count; index += 1) {
    if (reader.remaining < 4) break
    const type = reader.u16()
    const size = reader.u16()
    if (size < 4 || size - 4 > reader.remaining) break
    const value = reader.bytes(size - 4)
    switch (type) {
      case 0x0000:
        fillPattern =
          value.length >= 4
            ? new DataView(value.buffer, value.byteOffset, value.byteLength).getUint32(0, true)
            : (value[0] ?? 0)
        break
      case 0x0001:
        foreground = readBinaryColor(value, 0, theme)
        break
      case 0x0002:
        background = readBinaryColor(value, 0, theme)
        break
      case 0x0005: {
        const color = readBinaryColor(value, 0, theme)
        if (color) style.color = color
        break
      }
      case 0x0006:
      case 0x0007:
      case 0x0008:
      case 0x0009: {
        const side = readBorderSide(value, theme)
        if (!side) break
        const border = (style.border ?? {}) as ResolvedStyle['border']
        if (type === 0x0006) border.top = side
        else if (type === 0x0007) border.bottom = side
        else if (type === 0x0008) border.left = side
        else border.right = side
        style.border = border
        break
      }
      case 0x000b: {
        const side = readBorderSide(value, theme)
        if (side) style.vertical = side
        break
      }
      case 0x000c: {
        const side = readBorderSide(value, theme)
        if (side) style.horizontal = side
        break
      }
      case 0x000f: {
        const align = horizontalAlignment(value[0] ?? 0xff)
        if (align) style.align = align
        break
      }
      case 0x0010: {
        const valign = verticalAlignment(value[0] ?? 0xff)
        if (valign) style.valign = valign
        break
      }
      case 0x0019: {
        const weight = value.length >= 2 ? (value[0] ?? 0) | ((value[1] ?? 0) << 8) : 0
        if (weight >= 700) style.bold = true
        break
      }
      case 0x001c:
        if ((value[0] ?? 0) !== 0) style.italic = true
        break
      default:
        break
    }
  }

  if (fillPattern !== null) {
    const fill = resolveBinaryPatternFill(fillPattern, foreground, background)
    if (fill) {
      style.fill = fill.fill
      if (fill.fillPattern) style.fillPattern = fill.fillPattern
    }
  } else {
    const fill = foreground ?? background
    if (fill) style.fill = fill
  }
  return style
}

function readBorderSide(value: Uint8Array, theme: ThemeScheme): BorderSide | undefined {
  if (value.length < 10) return undefined
  const style = (value[8] ?? 0) | ((value[9] ?? 0) << 8)
  if (style === 0) return undefined
  const color = readBinaryColor(value, 0, theme) ?? DEFAULT_COLOR
  return {
    color,
    width: borderWidth(style),
    ...(borderDash(style) ? { dash: borderDash(style) } : {}),
  }
}

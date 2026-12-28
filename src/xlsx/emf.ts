/**
 * A small Enhanced Metafile (EMF) to SVG renderer for the records Office and
 * other spreadsheet writers store in picture media. It renders GDI records into
 * one SVG data URL so the browser can draw an EMF image without a converter.
 */

import { emfPlusToSvg } from './emf-plus'

type Point = { x: number; y: number }
type Rect = { left: number; top: number; right: number; bottom: number }
type Xform = [number, number, number, number, number, number]

type Pen = {
  color: string | null
  width: number
  style: number
  geometric: boolean
  dashes: number[]
}

type Brush = { color: string | null; style: number }

type Font = {
  height: number
  weight: number
  italic: boolean
  underline: boolean
  strike: boolean
  face: string
}

type PathState = {
  commands: string[]
  collecting: boolean
}

type State = {
  windowExt: Point
  windowOrg: Point
  viewportExt: Point
  viewportOrg: Point
  world: Xform
  pen: Pen
  brush: Brush
  font: Font
  textColor: string
  bkColor: string
  bkMode: number
  textAlign: number
  polyFillMode: number
  clip: Rect[] | null
  position: Point
  path: PathState
}

const EMF_SIGNATURE = 0x464d4520
const MAX_RECORDS = 1_000_000
const MAX_ELEMENTS = 50_000
const MAX_WORK = 1_000_000
const MAX_BITMAP_PIXELS = 2_000_000
const IDENTITY: Xform = [1, 0, 0, 1, 0, 0]
const DEFAULT_PEN: Pen = {
  color: '#000000',
  width: 1,
  style: 0,
  geometric: false,
  dashes: [],
}
const DEFAULT_BRUSH: Brush = { color: '#ffffff', style: 0 }
const DEFAULT_FONT: Font = {
  height: -12,
  weight: 400,
  italic: false,
  underline: false,
  strike: false,
  face: 'Arial',
}

class LimitReached extends Error {}

export function emfToSvg(bytes: Uint8Array): string | null {
  if (!(bytes instanceof Uint8Array) || bytes.length < 88) return null
  try {
    return renderEmf(bytes)
  } catch (cause) {
    if (cause instanceof LimitReached) return null
    return null
  }
}

export function emfToSvgDataUrl(bytes: Uint8Array): string | null {
  const svg = emfToSvg(bytes)
  if (svg === null) return null
  const encoded = base64Bytes(new TextEncoder().encode(svg))
  return `data:image/svg+xml;base64,${encoded}`
}

function renderEmf(bytes: Uint8Array): string | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== 1) return null
  const headerSize = view.getUint32(4, true)
  if (headerSize < 88 || headerSize > bytes.length) return null
  if (view.getUint32(40, true) !== EMF_SIGNATURE) return null
  const frameWidth = view.getInt32(24, true)
  const frameHeight = view.getInt32(28, true)
  if (!Number.isSafeInteger(frameWidth) || !Number.isSafeInteger(frameHeight)) return null
  const bounds: Rect = {
    left: view.getInt32(8, true),
    top: view.getInt32(12, true),
    right: view.getInt32(16, true),
    bottom: view.getInt32(20, true),
  }
  if (
    ![bounds.left, bounds.top, bounds.right, bounds.bottom].every(Number.isFinite) ||
    bounds.right <= bounds.left ||
    bounds.bottom <= bounds.top
  ) {
    return null
  }

  const objects = new Map<number, Pen | Brush | Font>()
  const saved: State[] = []
  const output: string[] = []
  const defs: string[] = []
  const emfPlusChunks: Uint8Array[] = []
  const clipIds = new Map<string, number>()
  let clipCounter = 0
  let elementCount = 0
  let work = 0
  let bitmapPixels = 0
  const spend = (amount: number): void => {
    work += amount
    if (work > MAX_WORK) throw new LimitReached()
  }

  const state: State = {
    windowExt: { x: 1, y: 1 },
    windowOrg: { x: 0, y: 0 },
    viewportExt: { x: 1, y: 1 },
    viewportOrg: { x: 0, y: 0 },
    world: [...IDENTITY] as Xform,
    pen: DEFAULT_PEN,
    brush: DEFAULT_BRUSH,
    font: DEFAULT_FONT,
    textColor: '#000000',
    bkColor: '#ffffff',
    bkMode: 2,
    textAlign: 0,
    polyFillMode: 1,
    clip: null,
    position: { x: 0, y: 0 },
    path: { commands: [], collecting: false },
  }

  const matrix = (): Xform => {
    const sx = state.windowExt.x === 0 ? 1 : state.viewportExt.x / state.windowExt.x
    const sy = state.windowExt.y === 0 ? 1 : state.viewportExt.y / state.windowExt.y
    const ox = state.viewportOrg.x - state.windowOrg.x * sx
    const oy = state.viewportOrg.y - state.windowOrg.y * sy
    const w = state.world
    return [w[0] * sx, w[1] * sy, w[2] * sx, w[3] * sy, w[4] * sx + ox, w[5] * sy + oy]
  }

  const clipId = (rects: Rect[]): number => {
    const key = rects
      .map((rect) => `${rect.left},${rect.top},${rect.right},${rect.bottom}`)
      .join(';')
    const existing = clipIds.get(key)
    if (existing !== undefined) return existing
    clipCounter += 1
    clipIds.set(key, clipCounter)
    const shapes = rects
      .map(
        (rect) =>
          `<rect x="${num(Math.min(rect.left, rect.right))}" y="${num(
            Math.min(rect.top, rect.bottom),
          )}" width="${num(Math.abs(rect.right - rect.left))}" height="${num(
            Math.abs(rect.bottom - rect.top),
          )}"/>`,
      )
      .join('')
    defs.push(`<clipPath id="clip${clipCounter}">${shapes}</clipPath>`)
    return clipCounter
  }

  const push = (content: string): void => {
    elementCount += 1
    if (elementCount > MAX_ELEMENTS) throw new LimitReached()
    if (state.clip) {
      if (
        state.clip.length === 0 ||
        state.clip.every((rect) => rect.right <= rect.left || rect.bottom <= rect.top)
      ) {
        return
      }
      content = `<g clip-path="url(#clip${clipId(state.clip)})">${content}</g>`
    }
    const m = matrix()
    if (m.some((value, index) => Math.abs(value - IDENTITY[index]!) > 1e-6)) {
      content = `<g transform="matrix(${m.map(num).join(' ')})">${content}</g>`
    }
    output.push(content)
  }

  const scaleOf = (): number => {
    const m = matrix()
    const sx = Math.hypot(m[0], m[1])
    const sy = Math.hypot(m[2], m[3])
    return Math.max(1e-6, (Math.abs(sx) + Math.abs(sy)) / 2)
  }

  const fillAttr = (): string => {
    const brush = state.brush
    if (!brush || brush.style === 1 || !brush.color) return 'none'
    return brush.color
  }

  const strokeAttrs = (): string => {
    const pen = state.pen
    if (!pen || pen.style === 5 || !pen.color) return 'stroke="none"'
    const scale = scaleOf()
    const width = pen.width > 0 ? pen.width : 1
    const strokeWidth = pen.geometric ? width : width / scale
    const attrs = [`stroke="${pen.color}"`, `stroke-width="${num(strokeWidth)}"`]
    const style = pen.style & 0x0f
    if (style >= 1 && style <= 4) {
      const pattern =
        style === 1 ? [4, 2] : style === 2 ? [1, 2] : style === 3 ? [4, 2, 1, 2] : [4, 2, 1, 2, 1, 2]
      attrs.push(
        `stroke-dasharray="${pattern.map((value) => num((pen.geometric ? value : value / scale))).join(' ')}"`,
      )
    } else if (style === 7 && pen.dashes.length > 0) {
      attrs.push(
        `stroke-dasharray="${pen.dashes
          .map((value) => num(pen.geometric ? value : value / scale))
          .join(' ')}"`,
      )
    }
    attrs.push('stroke-linejoin="round"', 'stroke-linecap="round"')
    return attrs.join(' ')
  }

  const fillRule = (): string => (state.polyFillMode === 2 ? 'nonzero' : 'evenodd')

  const drawRect = (rect: Rect): void => {
    const x = Math.min(rect.left, rect.right)
    const y = Math.min(rect.top, rect.bottom)
    const width = Math.abs(rect.right - rect.left)
    const height = Math.abs(rect.bottom - rect.top)
    const fill = fillAttr()
    const stroke = strokeAttrs()
    if (width <= 0 || height <= 0 || (fill === 'none' && stroke === 'stroke="none"')) return
    push(
      `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(
        height,
      )}" fill="${fill}" ${stroke}/>`,
    )
  }

  const drawRoundRect = (rect: Rect, cornerWidth: number, cornerHeight: number): void => {
    const x = Math.min(rect.left, rect.right)
    const y = Math.min(rect.top, rect.bottom)
    const width = Math.abs(rect.right - rect.left)
    const height = Math.abs(rect.bottom - rect.top)
    if (width <= 0 || height <= 0) return
    const fill = fillAttr()
    const stroke = strokeAttrs()
    if (fill === 'none' && stroke === 'stroke="none"') return
    const rx = Math.min(width / 2, Math.abs(cornerWidth) / 2)
    const ry = Math.min(height / 2, Math.abs(cornerHeight) / 2)
    push(
      `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(
        height,
      )}" rx="${num(rx)}" ry="${num(ry)}" fill="${fill}" ${stroke}/>`,
    )
  }

  const drawEllipse = (rect: Rect): void => {
    const cx = (rect.left + rect.right) / 2
    const cy = (rect.top + rect.bottom) / 2
    const rx = Math.abs(rect.right - rect.left) / 2
    const ry = Math.abs(rect.bottom - rect.top) / 2
    if (rx <= 0 || ry <= 0) return
    const fill = fillAttr()
    const stroke = strokeAttrs()
    if (fill === 'none' && stroke === 'stroke="none"') return
    push(
      `<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="${num(rx)}" ry="${num(
        ry,
      )}" fill="${fill}" ${stroke}/>`,
    )
  }

  const pathData = (points: Point[], closed: boolean): string =>
    points.map((point, index) => `${index === 0 ? 'M' : 'L'}${num(point.x)} ${num(point.y)}`).join(' ') +
    (closed ? ' Z' : '')

  const drawPolygon = (points: Point[], closed: boolean): void => {
    if (points.length < 2) return
    const fill = closed ? fillAttr() : 'none'
    const stroke = strokeAttrs()
    if (fill === 'none' && stroke === 'stroke="none"') return
    push(
      `<path d="${pathData(points, closed)}" fill="${fill}" ${stroke}${
        closed ? ` fill-rule="${fillRule()}"` : ''
      }/>`,
    )
  }

  const drawLine = (from: Point, to: Point): void => {
    const stroke = strokeAttrs()
    if (stroke === 'stroke="none"') return
    push(
      `<line x1="${num(from.x)}" y1="${num(from.y)}" x2="${num(to.x)}" y2="${num(
        to.y,
      )}" ${stroke}/>`,
    )
  }

  const drawCurrentPath = (fill: boolean, stroke: boolean): void => {
    const d = state.path.commands.join(' ')
    if (!d) return
    const fillValue = fill ? fillAttr() : 'none'
    const strokeValue = stroke ? strokeAttrs() : 'stroke="none"'
    if (fillValue === 'none' && strokeValue === 'stroke="none"') return
    push(
      `<path d="${d}" fill="${fillValue}" ${strokeValue}${
        fill ? ` fill-rule="${fillRule()}"` : ''
      }/>`,
    )
  }

  const appendPathCommand = (command: string): void => {
    state.path.commands.push(command)
  }

  const addLinePoint = (from: Point, to: Point): void => {
    if (state.path.collecting) appendPathCommand(`L${num(to.x)} ${num(to.y)}`)
    else drawLine(from, to)
  }

  const readPoint16 = (base: number, index: number): Point => ({
    x: view.getInt16(base + index * 4, true),
    y: view.getInt16(base + index * 4 + 2, true),
  })
  const readPoint32 = (base: number, index: number): Point => ({
    x: view.getInt32(base + index * 8, true),
    y: view.getInt32(base + index * 8 + 4, true),
  })
  const readRect = (base: number): Rect => ({
    left: view.getInt32(base, true),
    top: view.getInt32(base + 4, true),
    right: view.getInt32(base + 8, true),
    bottom: view.getInt32(base + 12, true),
  })

  const parsePoints = (
    recStart: number,
    size: number,
    pointsOffset: number,
    count: number,
    wide: boolean,
  ): Point[] | null => {
    const stride = wide ? 8 : 4
    if (count < 0 || count > MAX_WORK) return null
    if (pointsOffset + count * stride > size) return null
    spend(count)
    const points: Point[] = []
    for (let index = 0; index < count; index += 1) {
      points.push(
        wide ? readPoint32(recStart + pointsOffset, index) : readPoint16(recStart + pointsOffset, index),
      )
    }
    return points
  }

  const selectObject = (rawHandle: number): void => {
    const handle = rawHandle >>> 0
    if ((handle & 0x8000_0000) !== 0) {
      const index = handle & 0x7fff_ffff
      if (index === 6 || index === 7 || index === 8) {
        state.pen =
          index === 6
            ? { color: '#ffffff', width: 1, style: 0, geometric: false, dashes: [] }
            : index === 7
              ? { color: '#000000', width: 1, style: 0, geometric: false, dashes: [] }
              : { color: null, width: 1, style: 5, geometric: false, dashes: [] }
      } else if (index <= 5) {
        const colors = ['#ffffff', '#c0c0c0', '#808080', '#404040', '#000000', null]
        state.brush = { color: colors[index] ?? null, style: index === 5 ? 1 : 0 }
      } else if (index >= 0x0a && index <= 0x11) {
        state.font = DEFAULT_FONT
      }
      return
    }
    const object = objects.get(handle)
    if (!object) return
    if ('face' in object) {
      state.font = object
    } else if ('width' in object) {
      state.pen = object
    } else {
      state.brush = object
    }
  }

  const readFont = (recStart: number): Font => {
    const height = view.getInt32(recStart + 12, true)
    const weight = view.getInt32(recStart + 28, true)
    const italic = (bytes[recStart + 32] ?? 0) !== 0
    const underline = (bytes[recStart + 33] ?? 0) !== 0
    const strike = (bytes[recStart + 34] ?? 0) !== 0
    let face = ''
    for (let index = 0; index < 32; index += 1) {
      const code = view.getUint16(recStart + 40 + index * 2, true)
      if (code === 0) break
      face += String.fromCharCode(code)
    }
    return {
      height: height === 0 ? -12 : height,
      weight: Number.isFinite(weight) ? weight : 400,
      italic,
      underline,
      strike,
      face: face || 'Arial',
    }
  }

  const readBitmap = (
    recStart: number,
    size: number,
    offBmi: number,
    cbBmi: number,
    offBits: number,
    cbBits: number,
    useAlpha: boolean,
  ): string | null => {
    if (offBmi <= 0 || offBits <= 0 || cbBmi < 0 || cbBits < 0) return null
    if (offBmi + cbBmi > size || offBits + cbBits > size) return null
    const header = bytes.subarray(recStart + offBmi, recStart + offBmi + cbBmi)
    const bits = bytes.subarray(recStart + offBits, recStart + offBits + cbBits)
    return dibToPngDataUrl(header, bits, useAlpha, (pixels) => {
      bitmapPixels += pixels
      if (bitmapPixels > MAX_BITMAP_PIXELS) throw new LimitReached()
    })
  }

  const drawImage = (rect: Rect, source: string): void => {
    const x = Math.min(rect.left, rect.right)
    const y = Math.min(rect.top, rect.bottom)
    const width = Math.abs(rect.right - rect.left)
    const height = Math.abs(rect.bottom - rect.top)
    if (width <= 0 || height <= 0) return
    push(
      `<image x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(
        height,
      )}" preserveAspectRatio="none" href="${source}"/>`,
    )
  }

  const drawText = (recStart: number, size: number, unicode: boolean): void => {
    if (size < 76) return
    let ref = readPoint32(recStart + 36, 0)
    const chars = view.getUint32(recStart + 44, true)
    const offString = view.getUint32(recStart + 48, true)
    const options = view.getUint32(recStart + 52, true)
    const rect = readRect(recStart + 56)
    const offDx = view.getUint32(recStart + 72, true)
    const charBytes = unicode ? 2 : 1
    if (chars > 1_000_000 || offString + chars * charBytes > size) return
    if (offDx !== 0 && offDx + chars * 4 > size) return
    spend(chars)
    let text = ''
    if (unicode) {
      for (let index = 0; index < chars; index += 1) {
        const code = view.getUint16(recStart + offString + index * 2, true)
        if (code !== 0) text += String.fromCharCode(code)
      }
    } else {
      for (let index = 0; index < chars; index += 1) {
        text += String.fromCharCode(bytes[recStart + offString + index] ?? 0)
      }
    }
    if ((state.textAlign & 0x0001) !== 0) ref = { ...state.position }

    if ((options & 0x0002) !== 0) {
      const previous = state.brush
      state.brush = { color: state.bkColor, style: 0 }
      drawRect(rect)
      state.brush = previous
    }
    if (!text) return
    const horizontal = state.textAlign & 0x0006
    const anchor = horizontal === 0x0006 ? 'middle' : horizontal === 0x0002 ? 'end' : 'start'
    const vertical = state.textAlign & 0x0018
    const baseline =
      vertical === 0x0018 ? 'alphabetic' : vertical === 0x0008 ? 'text-after-edge' : 'text-before-edge'
    const sizeValue = Math.abs(state.font.height) || 12
    const weight = state.font.weight >= 600 ? '700' : '400'
    const decorations = [
      state.font.underline ? 'underline' : '',
      state.font.strike ? 'line-through' : '',
    ]
      .filter(Boolean)
      .join(' ')
    const attrs = [
      `x="${num(ref.x)}"`,
      `y="${num(ref.y)}"`,
      `font-family="${escapeAttr(state.font.face)}, sans-serif"`,
      `font-size="${num(sizeValue)}"`,
      `font-weight="${weight}"`,
      `font-style="${state.font.italic ? 'italic' : 'normal'}"`,
      `text-anchor="${anchor}"`,
      `dominant-baseline="${baseline}"`,
      `fill="${state.textColor}"`,
      ...(decorations ? [`text-decoration="${decorations}"`] : []),
    ]
    push(`<text ${attrs.join(' ')}>${escapeText(text)}</text>`)
    if ((state.textAlign & 0x0001) !== 0) {
      let advance = 0
      if (offDx !== 0) {
        for (let index = 0; index < chars; index += 1) {
          advance += view.getUint32(recStart + offDx + index * 4, true)
        }
      } else {
        advance = chars * sizeValue * 0.5
      }
      state.position = { x: state.position.x + advance, y: state.position.y }
    }
  }

  const drawRecordBitmap = (
    recStart: number,
    size: number,
    dest: Rect,
    offBmi: number,
    cbBmi: number,
    offBits: number,
    cbBits: number,
    useAlpha: boolean,
  ): void => {
    if (offBmi === 0 && offBits === 0 && cbBits === 0) {
      const previous = state.brush
      if (!previous || previous.style === 1 || !previous.color) return
      drawRect(dest)
      return
    }
    const source = readBitmap(recStart, size, offBmi, cbBmi, offBits, cbBits, useAlpha)
    if (source) drawImage(dest, source)
  }

  const saveState = (): void => {
    if (saved.length >= 10_000) throw new LimitReached()
    saved.push({
      ...state,
      windowExt: { ...state.windowExt },
      windowOrg: { ...state.windowOrg },
      viewportExt: { ...state.viewportExt },
      viewportOrg: { ...state.viewportOrg },
      world: [...state.world] as Xform,
      pen: { ...state.pen, dashes: [...state.pen.dashes] },
      brush: { ...state.brush },
      font: { ...state.font },
      clip: state.clip ? state.clip.map((rect) => ({ ...rect })) : null,
      position: { ...state.position },
      path: { commands: [...state.path.commands], collecting: state.path.collecting },
    })
  }

  const restoreState = (relative: number): void => {
    if (saved.length === 0) return
    let index = relative < 0 ? saved.length + relative : relative
    if (index < 0 || index >= saved.length) index = saved.length - 1
    const restored = saved[index]!
    saved.length = index
    state.windowExt = restored.windowExt
    state.windowOrg = restored.windowOrg
    state.viewportExt = restored.viewportExt
    state.viewportOrg = restored.viewportOrg
    state.world = restored.world
    state.pen = restored.pen
    state.brush = restored.brush
    state.font = restored.font
    state.textColor = restored.textColor
    state.bkColor = restored.bkColor
    state.bkMode = restored.bkMode
    state.textAlign = restored.textAlign
    state.polyFillMode = restored.polyFillMode
    state.clip = restored.clip
    state.position = restored.position
    state.path = restored.path
  }

  let recordCount = 0
  let sawEof = false
  let offset = 0
  const length = bytes.length
  while (offset + 8 <= length) {
    recordCount += 1
    if (recordCount > MAX_RECORDS) return null
    spend(1)
    const type = view.getUint32(offset, true)
    const size = view.getUint32(offset + 4, true)
    if (size < 8 || offset + size > length) return null
    const data = offset + 8

    switch (type) {
      case 9: // SETWINDOWEXTEX
        if (size >= 16) state.windowExt = { x: view.getInt32(data, true), y: view.getInt32(data + 4, true) }
        break
      case 10: // SETWINDOWORGEX
        if (size >= 16) state.windowOrg = { x: view.getInt32(data, true), y: view.getInt32(data + 4, true) }
        break
      case 11: // SETVIEWPORTEXTEX
        if (size >= 16) state.viewportExt = { x: view.getInt32(data, true), y: view.getInt32(data + 4, true) }
        break
      case 12: // SETVIEWPORTORGEX
        if (size >= 16) state.viewportOrg = { x: view.getInt32(data, true), y: view.getInt32(data + 4, true) }
        break
      case 14: // EOF
        sawEof = true
        offset = length
        continue
      case 17: // SETMAPMODE
        break
      case 18: // SETBKMODE
        if (size >= 12) state.bkMode = view.getUint32(data, true)
        break
      case 19: // SETPOLYFILLMODE
        if (size >= 12) state.polyFillMode = view.getUint32(data, true)
        break
      case 22: // SETTEXTALIGN
        if (size >= 12) state.textAlign = view.getUint32(data, true)
        break
      case 24: // SETTEXTCOLOR
        if (size >= 12) state.textColor = colorRef(view.getUint32(data, true))
        break
      case 25: // SETBKCOLOR
        if (size >= 12) state.bkColor = colorRef(view.getUint32(data, true))
        break
      case 27: // MOVETOEX
        if (size >= 16) {
          const point = { x: view.getInt32(data, true), y: view.getInt32(data + 4, true) }
          state.position = point
          if (state.path.collecting) appendPathCommand(`M${num(point.x)} ${num(point.y)}`)
        }
        break
      case 31: // SCALEVIEWPORTEXTEX
        if (size >= 24) {
          const xNum = view.getInt32(data, true)
          const xDen = view.getInt32(data + 4, true)
          const yNum = view.getInt32(data + 8, true)
          const yDen = view.getInt32(data + 12, true)
          if (xDen !== 0 && yDen !== 0) {
            state.viewportExt = {
              x: Math.round((state.viewportExt.x * xNum) / xDen),
              y: Math.round((state.viewportExt.y * yNum) / yDen),
            }
          }
        }
        break
      case 32: // SCALEWINDOWEXTEX
        if (size >= 24) {
          const xNum = view.getInt32(data, true)
          const xDen = view.getInt32(data + 4, true)
          const yNum = view.getInt32(data + 8, true)
          const yDen = view.getInt32(data + 12, true)
          if (xDen !== 0 && yDen !== 0) {
            state.windowExt = {
              x: Math.round((state.windowExt.x * xNum) / xDen),
              y: Math.round((state.windowExt.y * yNum) / yDen),
            }
          }
        }
        break
      case 30: // INTERSECTCLIPRECT
        if (size >= 24) {
          const rect = readRect(data)
          const existing = state.clip ?? [{ left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }]
          state.clip = existing.map((current) => ({
            left: Math.max(current.left, rect.left),
            top: Math.max(current.top, rect.top),
            right: Math.min(current.right, rect.right),
            bottom: Math.min(current.bottom, rect.bottom),
          }))
        }
        break
      case 33: // SAVEDC
        saveState()
        break
      case 34: // RESTOREDC
        if (size >= 12) restoreState(view.getInt32(data, true))
        break
      case 35: // SETWORLDTRANSFORM
        if (size >= 32) {
          state.world = [
            view.getFloat32(data, true),
            view.getFloat32(data + 4, true),
            view.getFloat32(data + 8, true),
            view.getFloat32(data + 12, true),
            view.getFloat32(data + 16, true),
            view.getFloat32(data + 20, true),
          ]
        }
        break
      case 36: // MODIFYWORLDTRANSFORM
        if (size >= 36) {
          const next: Xform = [
            view.getFloat32(data, true),
            view.getFloat32(data + 4, true),
            view.getFloat32(data + 8, true),
            view.getFloat32(data + 12, true),
            view.getFloat32(data + 16, true),
            view.getFloat32(data + 20, true),
          ]
          const mode = view.getUint32(data + 24, true)
          if (mode === 1) state.world = [...IDENTITY] as Xform
          else if (mode === 4) state.world = next
          else if (mode === 2) state.world = multiply(next, state.world)
          else if (mode === 3) state.world = multiply(state.world, next)
        }
        break
      case 37: // SELECTOBJECT
        if (size >= 12) selectObject(view.getUint32(data, true))
        break
      case 38: // CREATEPEN
        if (size >= 28) {
          const handle = view.getUint32(data, true)
          const style = view.getUint32(data + 4, true)
          objects.set(handle, {
            color: colorRef(view.getUint32(data + 16, true)),
            width: view.getInt32(data + 8, true),
            style,
            geometric: false,
            dashes: [],
          })
        }
        break
      case 39: // CREATEBRUSHINDIRECT
        if (size >= 24) {
          const handle = view.getUint32(data, true)
          const style = view.getUint32(data + 4, true)
          objects.set(handle, { style, color: colorRef(view.getUint32(data + 8, true)) })
        }
        break
      case 40: // DELETEOBJECT
        if (size >= 12) objects.delete(view.getUint32(data, true))
        break
      case 42: // ELLIPSE
        if (size >= 24) drawEllipse(readRect(data))
        break
      case 43: // RECTANGLE
        if (size >= 24) drawRect(readRect(data))
        break
      case 44: // ROUNDRECT
        if (size >= 32) {
          drawRoundRect(readRect(data), view.getInt32(data + 16, true), view.getInt32(data + 20, true))
        }
        break
      case 53: // EXTFLOODFILL
        break
      case 54: // LINETO
        if (size >= 16) {
          const to = { x: view.getInt32(data, true), y: view.getInt32(data + 4, true) }
          addLinePoint(state.position, to)
          state.position = to
        }
        break
      case 59: // BEGINPATH
        state.path = { commands: [], collecting: true }
        break
      case 60: // ENDPATH
        state.path.collecting = false
        break
      case 61: // CLOSEFIGURE
        if (state.path.commands.length > 0) state.path.commands.push('Z')
        break
      case 62: // FILLPATH
        drawCurrentPath(true, false)
        break
      case 63: // STROKEANDFILLPATH
        drawCurrentPath(true, true)
        break
      case 64: // STROKEPATH
        drawCurrentPath(false, true)
        break
      case 67: // SELECTCLIPPATH
        break
      case 68: // ABORTPATH
        state.path = { commands: [], collecting: false }
        break
      case 70: {
        // GDICOMMENT with an EMF+ extension stream
        if (size >= 16) {
          const commentSize = view.getUint32(data, true)
          if (commentSize >= 4 && 12 + commentSize <= size) {
            const signature = data + 4
            if (view.getUint32(signature, true) === 0x2b464d45) {
              emfPlusChunks.push(bytes.subarray(signature + 4, data + 4 + commentSize))
            }
          }
        }
        break
      }
      case 75: {
        // EXTSELECTCLIPRGN
        if (size < 16) return null
        const regionSize = view.getUint32(data, true)
        const mode = view.getUint32(data + 4, true)
        if (16 + regionSize > size) return null
        const region: Rect[] = []
        if (regionSize > 0) {
          if (regionSize < 48) return null
          const rgn = data + 8
          const kind = view.getUint32(rgn + 4, true)
          const count = view.getUint32(rgn + 8, true)
          if (kind !== 1 || count < 1 || count > 1_000_000) return null
          if (32 + count * 16 > regionSize) return null
          spend(count)
          for (let index = 0; index < count; index += 1) {
            region.push(readRect(rgn + 32 + index * 16))
          }
        }
        if (mode === 5) {
          state.clip = regionSize === 0 ? null : region
        } else if (mode === 1) {
          if (region.length > 0) {
            const existing = state.clip ?? [
              { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity },
            ]
            const next: Rect[] = []
            for (const current of existing) {
              for (const rect of region) {
                next.push({
                  left: Math.max(current.left, rect.left),
                  top: Math.max(current.top, rect.top),
                  right: Math.min(current.right, rect.right),
                  bottom: Math.min(current.bottom, rect.bottom),
                })
              }
            }
            state.clip = next
          }
        } else if (mode === 2 && region.length > 0) {
          state.clip = [...(state.clip ?? []), ...region]
        }
        break
      }
      case 76: {
        // BITBLT
        if (size < 100) break
        const dest = { left: view.getInt32(data + 16, true), top: view.getInt32(data + 20, true), right: 0, bottom: 0 }
        dest.right = dest.left + view.getInt32(data + 24, true)
        dest.bottom = dest.top + view.getInt32(data + 28, true)
        drawRecordBitmap(
          data - 8,
          size,
          dest,
          view.getUint32(data + 76, true),
          view.getUint32(data + 80, true),
          view.getUint32(data + 84, true),
          view.getUint32(data + 88, true),
          false,
        )
        break
      }
      case 77: {
        // STRETCHBLT
        if (size < 108) break
        const dest = { left: view.getInt32(data + 16, true), top: view.getInt32(data + 20, true), right: 0, bottom: 0 }
        dest.right = dest.left + view.getInt32(data + 24, true)
        dest.bottom = dest.top + view.getInt32(data + 28, true)
        drawRecordBitmap(
          data - 8,
          size,
          dest,
          view.getUint32(data + 76, true),
          view.getUint32(data + 80, true),
          view.getUint32(data + 84, true),
          view.getUint32(data + 88, true),
          false,
        )
        break
      }
      case 81: {
        // STRETCHDIBITS
        if (size < 80) break
        const dest = {
          left: view.getInt32(data + 16, true),
          top: view.getInt32(data + 20, true),
          right: 0,
          bottom: 0,
        }
        const cxDest = view.getInt32(data + 64, true)
        const cyDest = view.getInt32(data + 68, true)
        dest.right = dest.left + cxDest
        dest.bottom = dest.top + cyDest
        const source = readBitmap(
          data - 8,
          size,
          view.getUint32(data + 40, true),
          view.getUint32(data + 44, true),
          view.getUint32(data + 48, true),
          view.getUint32(data + 52, true),
          false,
        )
        if (source) drawImage(dest, source)
        break
      }
      case 82: // EXTCREATEFONTINDIRECTW
        if (size >= 104) {
          objects.set(view.getUint32(data, true), readFont(data - 8))
        }
        break
      case 83: // EXTTEXTOUTA
        drawText(data - 8, size, false)
        break
      case 84: // EXTTEXTOUTW
        drawText(data - 8, size, true)
        break
      case 86: // POLYGON16
      case 3: // POLYGON
      case 87: // POLYLINE16
      case 4: {
        // POLYLINE
        if (size < 28) break
        const base = data - 8
        const count = view.getUint32(base + 24, true)
        const points = parsePoints(base, size, 28, count, type === 3 || type === 4)
        if (points) drawPolygon(points, type === 86 || type === 3)
        break
      }
      case 89: // POLYLINETO16
      case 6: {
        // POLYLINETO
        if (size < 28) break
        const base = data - 8
        const count = view.getUint32(base + 24, true)
        const points = parsePoints(base, size, 28, count, type === 6)
        if (!points) break
        let from = state.position
        for (const point of points) {
          addLinePoint(from, point)
          from = point
        }
        state.position = from
        break
      }
      case 91: // POLYPOLYGON16
      case 8: {
        // POLYPOLYGON
        if (size < 32) break
        const base = data - 8
        const polygons = view.getUint32(base + 24, true)
        const total = view.getUint32(base + 28, true)
        if (polygons > 1_000_000 || total > 1_000_000) break
        const countsOffset = base + 32
        const pointsOffset = 32 + polygons * 4
        if (pointsOffset > size) break
        const points = parsePoints(base, size, pointsOffset, total, type === 8)
        if (!points) break
        let index = 0
        for (let polygon = 0; polygon < polygons; polygon += 1) {
          const count = view.getUint32(countsOffset + polygon * 4, true)
          if (index + count > points.length) break
          drawPolygon(points.slice(index, index + count), true)
          index += count
        }
        break
      }
      case 90: // POLYPOLYLINE16
      case 7: {
        // POLYPOLYLINE
        if (size < 32) break
        const base = data - 8
        const polygons = view.getUint32(base + 24, true)
        const total = view.getUint32(base + 28, true)
        if (polygons > 1_000_000 || total > 1_000_000) break
        const countsOffset = base + 32
        const pointsOffset = 32 + polygons * 4
        if (pointsOffset > size) break
        const points = parsePoints(base, size, pointsOffset, total, type === 7)
        if (!points) break
        let index = 0
        for (let line = 0; line < polygons; line += 1) {
          const count = view.getUint32(countsOffset + line * 4, true)
          if (index + count > points.length) break
          drawPolygon(points.slice(index, index + count), false)
          index += count
        }
        break
      }
      case 95: // EXTCREATEPEN
        if (size >= 52) {
          const handle = view.getUint32(data, true)
          const style = view.getUint32(data + 20, true)
          const width = view.getInt32(data + 24, true)
          const brushStyle = view.getUint32(data + 28, true)
          const color = colorRef(view.getUint32(data + 32, true))
          const entries = Math.min(1024, view.getUint32(data + 40, true))
          const dashes: number[] = []
          const entriesStart = data + 44
          if (entriesStart + entries * 4 <= offset + size) {
            for (let index = 0; index < entries; index += 1) {
              dashes.push(view.getUint32(entriesStart + index * 4, true))
            }
          }
          objects.set(handle, {
            color: brushStyle === 1 ? null : color,
            width,
            style,
            geometric: (style & 0x0001_0000) !== 0,
            dashes,
          })
        }
        break
      case 114: {
        // ALPHABLEND
        if (size < 108) break
        const dest = { left: view.getInt32(data + 16, true), top: view.getInt32(data + 20, true), right: 0, bottom: 0 }
        dest.right = dest.left + view.getInt32(data + 24, true)
        dest.bottom = dest.top + view.getInt32(data + 28, true)
        const alphaFormat = bytes[data + 35] ?? 0
        const source = readBitmap(
          data - 8,
          size,
          view.getUint32(data + 76, true),
          view.getUint32(data + 80, true),
          view.getUint32(data + 84, true),
          view.getUint32(data + 88, true),
          alphaFormat === 1,
        )
        if (source) drawImage(dest, source)
        break
      }
      default:
        break
    }

    offset += size
  }
  if (!sawEof) return null

  let usedDefs = defs.join('')
  let body = joinPath(output)
  if (emfPlusChunks.length > 0) {
    const total = emfPlusChunks.reduce((sum, chunk) => sum + chunk.length, 0)
    const plusBytes = new Uint8Array(total)
    let at = 0
    for (const chunk of emfPlusChunks) {
      plusBytes.set(chunk, at)
      at += chunk.length
    }
    const plus = emfPlusToSvg(plusBytes, bounds, (header, bits, useAlpha, onPixels) =>
      dibToPngDataUrl(header, bits, useAlpha, onPixels),
    )
    if (plus?.drawing) {
      usedDefs = plus.defs
      body = plus.fragment
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(bounds.left)} ${num(
    bounds.top,
  )} ${num(bounds.right - bounds.left)} ${num(bounds.bottom - bounds.top)}" width="${num(
    bounds.right - bounds.left,
  )}" height="${num(bounds.bottom - bounds.top)}">${
    usedDefs.length > 0 ? `<defs>${usedDefs}</defs>` : ''
  }${body}</svg>`
  return svg
}

function multiply(left: Xform, right: Xform): Xform {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5],
  ]
}

function colorRef(value: number): string {
  const raw = value >>> 0
  const red = raw & 0xff
  const green = (raw >>> 8) & 0xff
  const blue = (raw >>> 16) & 0xff
  return `#${hex2(red)}${hex2(green)}${hex2(blue)}`
}

function hex2(value: number): string {
  return value.toString(16).padStart(2, '0')
}

function num(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

function escapeAttr(value: string): string {
  return stripControls(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeText(value: string): string {
  return stripControls(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function stripControls(value: string): string {
  let out = ''
  for (const character of value) {
    const code = character.charCodeAt(0)
    if (
      (code >= 0x20 && code !== 0xfffe && code !== 0xffff) ||
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d
    ) {
      out += character
    }
  }
  return out
}

function joinPath(parts: string[]): string {
  let result = ''
  for (const part of parts) result += part
  return result
}

export function dibToPngDataUrl(
  header: Uint8Array,
  bits: Uint8Array,
  useAlpha: boolean,
  onPixels: (pixels: number) => void = () => {},
): string | null {
  if (header.length < 12) return null
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength)
  const headerSize = view.getUint32(0, true)
  const core = headerSize === 12
  if (core ? header.length < 12 : headerSize < 40 || headerSize > header.length) return null
  const width = core ? view.getUint16(4, true) : view.getInt32(4, true)
  const rawHeight = core ? view.getUint16(6, true) : view.getInt32(8, true)
  const height = Math.abs(rawHeight)
  const bitCount = core ? view.getUint16(10, true) : view.getUint16(14, true)
  const compression = core ? 0 : view.getUint32(16, true)
  if (width <= 0 || height <= 0 || width * height > MAX_BITMAP_PIXELS) return null
  onPixels(width * height)

  if (compression === 4) return `data:image/jpeg;base64,${base64Bytes(bits)}`
  if (compression === 5) return `data:image/png;base64,${base64Bytes(bits)}`
  if (compression !== 0 && compression !== 3) return null
  if (![1, 4, 8, 16, 24, 32].includes(bitCount)) return null

  const clrUsed = core ? 0 : view.getUint32(32, true)
  const paletteCount = bitCount <= 8 ? clrUsed || 1 << bitCount : 0
  if (paletteCount > 256) return null
  const paletteEntry = core ? 3 : 4
  const paletteOffset = headerSize
  if (paletteOffset + paletteCount * paletteEntry > header.length) return null
  const palette = new Uint8Array(paletteCount * 4)
  if (core) {
    for (let index = 0; index < paletteCount; index += 1) {
      const from = paletteOffset + index * 3
      palette[index * 4] = header[from] ?? 0
      palette[index * 4 + 1] = header[from + 1] ?? 0
      palette[index * 4 + 2] = header[from + 2] ?? 0
    }
  } else {
    palette.set(header.subarray(paletteOffset, paletteOffset + paletteCount * 4))
  }

  let redMask = 0
  let greenMask = 0
  let blueMask = 0
  let alphaMask = 0
  if (compression === 3 && header.length >= 52) {
    redMask = view.getUint32(40, true)
    greenMask = view.getUint32(44, true)
    blueMask = view.getUint32(48, true)
    if (header.length >= 56) alphaMask = view.getUint32(52, true)
  } else if (bitCount === 16) {
    redMask = 0x7c00
    greenMask = 0x03e0
    blueMask = 0x001f
  }

  const rowBytes = Math.floor((width * bitCount + 31) / 32) * 4
  if (rowBytes <= 0 || rowBytes * height > bits.length) return null
  const rgba = new Uint8Array(width * height * 4)
  const bitsView = new DataView(bits.buffer, bits.byteOffset, bits.byteLength)

  for (let y = 0; y < height; y += 1) {
    const sourceY = rawHeight > 0 ? height - 1 - y : y
    const row = sourceY * rowBytes
    for (let x = 0; x < width; x += 1) {
      const target = (y * width + x) * 4
      if (bitCount === 1 || bitCount === 4 || bitCount === 8) {
        let index: number
        if (bitCount === 8) index = bits[row + x] ?? 0
        else if (bitCount === 4) {
          const byte = bits[row + (x >>> 1)] ?? 0
          index = (x & 1) === 0 ? byte >>> 4 : byte & 0x0f
        } else {
          const byte = bits[row + (x >>> 3)] ?? 0
          index = (byte >>> (7 - (x & 7))) & 1
        }
        const entry = index * 4
        rgba[target] = palette[entry + 2] ?? 0
        rgba[target + 1] = palette[entry + 1] ?? 0
        rgba[target + 2] = palette[entry] ?? 0
        rgba[target + 3] = 255
      } else if (bitCount === 16) {
        const pixel = bitsView.getUint16(row + x * 2, true)
        rgba[target] = extractChannel(pixel, redMask)
        rgba[target + 1] = extractChannel(pixel, greenMask)
        rgba[target + 2] = extractChannel(pixel, blueMask)
        rgba[target + 3] = alphaMask ? extractChannel(pixel, alphaMask) : 255
      } else if (bitCount === 24) {
        const at = row + x * 3
        rgba[target] = bits[at + 2] ?? 0
        rgba[target + 1] = bits[at + 1] ?? 0
        rgba[target + 2] = bits[at] ?? 0
        rgba[target + 3] = 255
      } else {
        const at = row + x * 4
        const pixel = bitsView.getUint32(at, true)
        if (redMask || greenMask || blueMask) {
          rgba[target] = extractChannel(pixel, redMask)
          rgba[target + 1] = extractChannel(pixel, greenMask)
          rgba[target + 2] = extractChannel(pixel, blueMask)
          rgba[target + 3] = alphaMask
            ? extractChannel(pixel, alphaMask)
            : useAlpha
              ? (pixel >>> 24) & 0xff
              : 255
        } else {
          rgba[target] = bits[at + 2] ?? 0
          rgba[target + 1] = bits[at + 1] ?? 0
          rgba[target + 2] = bits[at] ?? 0
          rgba[target + 3] = useAlpha ? (bits[at + 3] ?? 255) : 255
        }
      }
    }
  }

  const png = encodePng(width, height, rgba)
  return `data:image/png;base64,${base64Bytes(png)}`
}

function extractChannel(pixel: number, mask: number): number {
  if (mask === 0) return 0
  let shift = 0
  let shifted = mask >>> 0
  while ((shifted & 1) === 0 && shift < 32) {
    shifted >>>= 1
    shift += 1
  }
  const value = ((pixel & mask) >>> shift) >>> 0
  if (shifted === 255) return value
  return Math.round((value * 255) / Math.max(1, shifted))
}

function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const stride = width * 4
  const raw = new Uint8Array(height * (stride + 1))
  for (let y = 0; y < height; y += 1) {
    const target = y * (stride + 1)
    raw[target] = 0
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), target + 1)
  }
  const compressed = zlibStored(raw)
  const chunks: Uint8Array[] = []
  const signature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  chunks.push(signature)
  const ihdr = new Uint8Array(13)
  const ihdrView = new DataView(ihdr.buffer)
  ihdrView.setUint32(0, width, false)
  ihdrView.setUint32(4, height, false)
  ihdr[8] = 8
  ihdr[9] = 6
  chunks.push(pngChunk('IHDR', ihdr))
  chunks.push(pngChunk('IDAT', compressed))
  chunks.push(pngChunk('IEND', new Uint8Array(0)))
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.length
  }
  return out
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length, false)
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index)
  out.set(data, 8)
  const crcInput = out.subarray(4, 8 + data.length)
  view.setUint32(8 + data.length, crc32(crcInput), false)
  return out
}

function zlibStored(data: Uint8Array): Uint8Array {
  const blocks = Math.max(1, Math.ceil(data.length / 65535))
  const out = new Uint8Array(2 + data.length + blocks * 5 + 4)
  let at = 0
  out[at++] = 0x78
  out[at++] = 0x01
  const view = new DataView(out.buffer)
  for (let block = 0; block < blocks; block += 1) {
    const start = block * 65535
    const length = Math.min(65535, data.length - start)
    out[at++] = block === blocks - 1 ? 1 : 0
    view.setUint16(at, length, true)
    at += 2
    view.setUint16(at, ~length & 0xffff, true)
    at += 2
    out.set(data.subarray(start, start + length), at)
    at += length
  }
  view.setUint32(at, adler32(data), false)
  at += 4
  return out.subarray(0, at)
}

let crcTable: Uint32Array | null = null

function crc32(data: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256)
    for (let index = 0; index < 256; index += 1) {
      let value = index
      for (let bit = 0; bit < 8; bit += 1) {
        value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
      }
      crcTable[index] = value >>> 0
    }
  }
  let crc = 0xffffffff
  for (let index = 0; index < data.length; index += 1) {
    crc = crcTable[(crc ^ data[index]!) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function adler32(data: Uint8Array): number {
  let a = 1
  let b = 0
  for (let index = 0; index < data.length; index += 1) {
    a = (a + data[index]!) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function base64Bytes(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x2000
  for (let at = 0; at < bytes.length; at += chunk) {
    binary += String.fromCharCode(...bytes.subarray(at, Math.min(bytes.length, at + chunk)))
  }
  return btoa(binary)
}

import { dibToPngDataUrl } from './emf'

/** A small Windows Metafile (WMF) to SVG renderer for workbook pictures. */

type Point = { x: number; y: number }
type Rect = { left: number; top: number; right: number; bottom: number }
type Pen = { color: string | null; width: number; style: number }
type Brush = { color: string | null; style: number }
type Font = { height: number; weight: number; italic: boolean; underline: boolean; strike: boolean; face: string }
type Object = { kind: 'pen'; pen: Pen } | { kind: 'brush'; brush: Brush } | { kind: 'font'; font: Font }

const MAX_RECORDS = 1_000_000
const MAX_ELEMENTS = 50_000
const MAX_WORK = 1_000_000
const MAX_BITMAP_PIXELS = 2_000_000

const PLACEABLE_KEY = 0x9ac6cdd7

class LimitReached extends Error {}

export function wmfToSvg(bytes: Uint8Array): string | null {
  if (!(bytes instanceof Uint8Array) || bytes.length < 18) return null
  try {
    return renderWmf(bytes)
  } catch {
    return null
  }
}

export function wmfToSvgDataUrl(bytes: Uint8Array): string | null {
  const svg = wmfToSvg(bytes)
  if (svg === null) return null
  return `data:image/svg+xml;base64,${base64Bytes(new TextEncoder().encode(svg))}`
}

function renderWmf(bytes: Uint8Array): string | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 0
  let placeable: Rect | null = null
  if (bytes.length >= 4 && view.getUint32(0, true) === PLACEABLE_KEY) {
    if (bytes.length < 22) return null
    const left = view.getInt16(6, true)
    const top = view.getInt16(8, true)
    const right = view.getInt16(10, true)
    const bottom = view.getInt16(12, true)
    if (right <= left || bottom <= top) return null
    placeable = { left, top, right, bottom }
    offset = 22
  }
  if (offset + 18 > bytes.length) return null
  const type = view.getUint16(offset, true)
  const headerSize = view.getUint16(offset + 2, true)
  const version = view.getUint16(offset + 4, true)
  if ((type !== 1 && type !== 2) || headerSize < 9 || (version !== 0x0100 && version !== 0x0300)) {
    return null
  }
  const headerWords = headerSize
  if (offset + headerWords * 2 > bytes.length) return null
  offset += headerWords * 2

  const width = placeable ? placeable.right - placeable.left : 0
  const height = placeable ? placeable.bottom - placeable.top : 0
  const state = {
    windowOrg: { x: 0, y: 0 },
    windowExt: { x: width || 1, y: height || 1 },
    viewportOrg: { x: 0, y: 0 },
    viewportExt: { x: width || 1, y: height || 1 },
    pen: { color: '#000000', width: 1, style: 0 } as Pen,
    brush: { color: '#ffffff', style: 0 } as Brush,
    font: { height: -12, weight: 400, italic: false, underline: false, strike: false, face: 'Arial' } as Font,
    textColor: '#000000',
    bkColor: '#ffffff',
    bkMode: 2,
    polyFillMode: 1,
    textAlign: 0,
    clip: null as Rect | null,
    position: { x: 0, y: 0 },
  }
  const objects: (Object | null)[] = []
  const saved: typeof state[] = []
  const output: string[] = []
  const diffPoints: Point[] = []
  const diffRects: Rect[] = []
  let elementCount = 0
  let work = 0
  let bitmapPixels = 0
  const spend = (amount: number): void => {
    work += amount
    if (work > MAX_WORK) throw new LimitReached()
  }

  const mapPoint = (x: number, y: number): Point => {
    if (!placeable) return { x, y }
    const sx = state.windowExt.x === 0 ? 1 : state.viewportExt.x / state.windowExt.x
    const sy = state.windowExt.y === 0 ? 1 : state.viewportExt.y / state.windowExt.y
    return {
      x: state.viewportOrg.x + (x - state.windowOrg.x) * sx,
      y: state.viewportOrg.y + (y - state.windowOrg.y) * sy,
    }
  }
  const scale = (): number => {
    if (!placeable) return 1
    const sx = state.windowExt.x === 0 ? 1 : Math.abs(state.viewportExt.x / state.windowExt.x)
    const sy = state.windowExt.y === 0 ? 1 : Math.abs(state.viewportExt.y / state.windowExt.y)
    return Math.max(1e-6, (sx + sy) / 2)
  }

  const recordPoint = (point: Point): void => {
    diffPoints.push(point)
  }
  const recordRect = (rect: Rect): void => {
    diffRects.push(rect)
  }

  const addWork = (point: Point): void => {
    recordPoint(point)
  }
  const mappedRect = (rect: Rect): Rect => {
    const a = mapPoint(rect.left, rect.top)
    const b = mapPoint(rect.right, rect.bottom)
    return {
      left: Math.min(a.x, b.x),
      top: Math.min(a.y, b.y),
      right: Math.max(a.x, b.x),
      bottom: Math.max(a.y, b.y),
    }
  }
  const push = (content: string): void => {
    elementCount += 1
    if (elementCount > MAX_ELEMENTS) throw new LimitReached()
    output.push(content)
  }
  const fillAttr = (): string => (state.brush.style === 1 || !state.brush.color ? 'none' : state.brush.color)
  const strokeAttrs = (): string => {
    if (state.pen.style === 5 || !state.pen.color) return 'stroke="none"'
    const widthPx = state.pen.width > 0 ? state.pen.width * scale() : 1
    const dash =
      state.pen.style >= 1 && state.pen.style <= 4
        ? ` stroke-dasharray="${state.pen.style === 1 ? '4 2' : state.pen.style === 2 ? '1 2' : state.pen.style === 3 ? '4 2 1 2' : '4 2 1 2 1 2'}"`
        : ''
    return `stroke="${state.pen.color}" stroke-width="${num(widthPx)}" stroke-linejoin="round" stroke-linecap="round"${dash}`
  }
  const clipAttr = (): string => {
    if (!state.clip) return ''
    const r = mappedRect(state.clip)
    if (r.right <= r.left || r.bottom <= r.top) return ''
    return ` clip-path="url(#wmf-clip-${clipIndex(r)})"`
  }
  const clips: string[] = []
  const clipIds = new Map<string, number>()
  const clipIndex = (rect: Rect): number => {
    const key = `${rect.left},${rect.top},${rect.right},${rect.bottom}`
    const existing = clipIds.get(key)
    if (existing !== undefined) return existing
    const id = clips.length + 1
    clipIds.set(key, id)
    clips.push(
      `<clipPath id="wmf-clip-${id}"><rect x="${num(rect.left)}" y="${num(rect.top)}" width="${num(
        rect.right - rect.left,
      )}" height="${num(rect.bottom - rect.top)}"/></clipPath>`,
    )
    return id
  }

  const fillRule = (): string => (state.polyFillMode === 2 ? 'nonzero' : 'evenodd')
  const drawPath = (points: Point[], closed: boolean): void => {
    if (points.length < 2) return
    const mapped = points.map((point) => mapPoint(point.x, point.y))
    for (const point of mapped) addWork(point)
    const fill = closed ? fillAttr() : 'none'
    const stroke = strokeAttrs()
    if (fill === 'none' && stroke === 'stroke="none"') return
    const d =
      mapped.map((point, index) => `${index === 0 ? 'M' : 'L'}${num(point.x)} ${num(point.y)}`).join(' ') +
      (closed ? ' Z' : '')
    const clip = clipAttr()
    push(`<g${clip}><path d="${d}" fill="${fill}" ${stroke}${closed ? ` fill-rule="${fillRule()}"` : ''}/></g>`)
  }
  const drawRect = (rect: Rect, rx = 0, ry = 0): void => {
    const r = mappedRect(rect)
    recordRect(r)
    if (r.right <= r.left || r.bottom <= r.top) return
    const fill = fillAttr()
    const stroke = strokeAttrs()
    if (fill === 'none' && stroke === 'stroke="none"') return
    const radius =
      rx > 0 || ry > 0
        ? ` rx="${num(Math.min((r.right - r.left) / 2, Math.abs(rx) * scale() / 2))}" ry="${num(
            Math.min((r.bottom - r.top) / 2, Math.abs(ry) * scale() / 2),
          )}"`
        : ''
    push(
      `<g${clipAttr()}><rect x="${num(r.left)}" y="${num(r.top)}" width="${num(r.right - r.left)}" height="${num(
        r.bottom - r.top,
      )}"${radius} fill="${fill}" ${stroke}/></g>`,
    )
  }
  const drawEllipse = (rect: Rect): void => {
    const r = mappedRect(rect)
    recordRect(r)
    const width = r.right - r.left
    const height = r.bottom - r.top
    if (width <= 0 || height <= 0) return
    const fill = fillAttr()
    const stroke = strokeAttrs()
    if (fill === 'none' && stroke === 'stroke="none"') return
    push(
      `<g${clipAttr()}><ellipse cx="${num((r.left + r.right) / 2)}" cy="${num((r.top + r.bottom) / 2)}" rx="${num(
        width / 2,
      )}" ry="${num(height / 2)}" fill="${fill}" ${stroke}/></g>`,
    )
  }
  const drawImage = (rect: Rect, source: string): void => {
    const r = mappedRect(rect)
    recordRect(r)
    if (r.right <= r.left || r.bottom <= r.top) return
    push(
      `<g${clipAttr()}><image x="${num(r.left)}" y="${num(r.top)}" width="${num(r.right - r.left)}" height="${num(
        r.bottom - r.top,
      )}" preserveAspectRatio="none" href="${source}"/></g>`,
    )
  }
  const drawText = (x: number, y: number, text: string): void => {
    if (!text) return
    spend(text.length)
    const p = mapPoint(x, y)
    addWork(p)
    const size = Math.max(1, Math.abs(state.font.height) * scale())
    const weight = state.font.weight >= 700 ? '700' : '400'
    const attrs = [
      `x="${num(p.x)}"`,
      `y="${num(p.y)}"`,
      `font-family="${escapeAttr(state.font.face)}, sans-serif"`,
      `font-size="${num(size)}"`,
      `font-weight="${weight}"`,
      `font-style="${state.font.italic ? 'italic' : 'normal'}"`,
      `text-decoration="${[state.font.underline ? 'underline' : '', state.font.strike ? 'line-through' : ''].filter(Boolean).join(' ') || 'none'}"`,
      `fill="${state.textColor}"`,
    ]
    push(`<g${clipAttr()}><text ${attrs.join(' ')}>${escapeText(text)}</text></g>`)
  }

  const selectObject = (index: number): void => {
    const raw = index & 0xffff
    if ((raw & 0x8000) !== 0) {
      const stock = raw & 0x7fff
      if (stock >= 6 && stock <= 8) {
        state.pen =
          stock === 6
            ? { color: '#ffffff', width: 1, style: 0 }
            : stock === 7
              ? { color: '#000000', width: 1, style: 0 }
              : { color: null, width: 1, style: 5 }
      } else if (stock <= 5) {
        const colors = ['#ffffff', '#c0c0c0', '#808080', '#404040', '#000000', null]
        state.brush = { color: colors[stock] ?? null, style: stock === 5 ? 1 : 0 }
      }
      return
    }
    const object = objects[raw]
    if (!object) return
    if (object.kind === 'pen') state.pen = object.pen
    else if (object.kind === 'brush') state.brush = object.brush
    else state.font = object.font
  }
  const addObject = (object: Object): void => {
    if (objects.length >= 10_000) throw new LimitReached()
    const free = objects.indexOf(null)
    if (free >= 0) objects[free] = object
    else objects.push(object)
  }

  const dibImage = (dib: Uint8Array): string | null => {
    if (dib.length < 12) return null
    const dibView = new DataView(dib.buffer, dib.byteOffset, dib.byteLength)
    const headerSize = dibView.getUint32(0, true)
    if (headerSize !== 12 && (headerSize < 40 || headerSize > dib.length)) return null
    const bitCount = headerSize === 12 ? dibView.getUint16(10, true) : dibView.getUint16(14, true)
    const compression = headerSize === 12 ? 0 : dibView.getUint32(16, true)
    const clrUsed = headerSize === 12 ? 0 : dibView.getUint32(32, true)
    const paletteCount = bitCount <= 8 ? clrUsed || 1 << bitCount : 0
    if (paletteCount > 256) return null
    const paletteBytes = paletteCount * (headerSize === 12 ? 3 : 4)
    let headerEnd = headerSize + paletteBytes
    if (compression === 3 && headerSize === 40) headerEnd += 12
    if (headerEnd > dib.length) return null
    const header = dib.subarray(0, headerEnd)
    const bits = dib.subarray(headerEnd)
    if (bitCount === 24 || bitCount === 32) {
      const width = headerSize === 12 ? dibView.getUint16(4, true) : dibView.getInt32(4, true)
      const rawHeight = headerSize === 12 ? dibView.getUint16(6, true) : dibView.getInt32(8, true)
      const height = Math.abs(rawHeight)
      const rowBytes = Math.floor((width * bitCount + 31) / 32) * 4
      if (rowBytes * height > bits.length) return null
    }
    return dibToPngDataUrl(header, bits, false, (pixels) => {
      bitmapPixels += pixels
      if (bitmapPixels > MAX_BITMAP_PIXELS) throw new LimitReached()
    })
  }
  const readPoints = (base: number, size: number, count: number): Point[] | null => {
    if (count < 0 || count > MAX_WORK || 2 + count * 4 > size) return null
    spend(count)
    const points: Point[] = []
    for (let index = 0; index < count; index += 1) {
      const at = base + 2 + index * 4
      points.push({ x: view.getInt16(at, true), y: view.getInt16(at + 2, true) })
    }
    return points
  }
  const readRectFields = (base: number): Rect => ({
    bottom: view.getInt16(base, true),
    right: view.getInt16(base + 2, true),
    top: view.getInt16(base + 4, true),
    left: view.getInt16(base + 6, true),
  })

  let recordCount = 0
  let sawEof = false
  while (offset + 6 <= bytes.length) {
    recordCount += 1
    if (recordCount > MAX_RECORDS) return null
    spend(1)
    const words = view.getUint32(offset, true)
    const fn = view.getUint16(offset + 4, true)
    if (words < 3 || offset + words * 2 > bytes.length) return null
    const p = offset + 6
    const size = words * 2 - 6
    switch (fn) {
      case 0x0000:
        sawEof = true
        offset = bytes.length
        continue
      case 0x001e:
        if (saved.length >= 10_000) return null
        saved.push({
          ...state,
          windowOrg: { ...state.windowOrg },
          windowExt: { ...state.windowExt },
          viewportOrg: { ...state.viewportOrg },
          viewportExt: { ...state.viewportExt },
          pen: { ...state.pen },
          brush: { ...state.brush },
          font: { ...state.font },
          clip: state.clip ? { ...state.clip } : null,
          position: { ...state.position },
        })
        break
      case 0x0127: {
        if (size < 2 || saved.length === 0) break
        const relative = view.getInt16(p, true)
        let index = relative < 0 ? saved.length + relative : relative
        if (index < 0 || index >= saved.length) index = saved.length - 1
        const restored = saved[index]!
        saved.length = index
        Object.assign(state, restored, {
          windowOrg: { ...restored.windowOrg },
          windowExt: { ...restored.windowExt },
          viewportOrg: { ...restored.viewportOrg },
          viewportExt: { ...restored.viewportExt },
          pen: { ...restored.pen },
          brush: { ...restored.brush },
          font: { ...restored.font },
          clip: restored.clip ? { ...restored.clip } : null,
          position: { ...restored.position },
        })
        break
      }
      case 0x020b:
        if (size >= 4) {
          state.windowOrg.y = view.getInt16(p, true)
          state.windowOrg.x = view.getInt16(p + 2, true)
        }
        break
      case 0x020c:
        if (size >= 4) {
          state.windowExt.y = view.getInt16(p, true)
          state.windowExt.x = view.getInt16(p + 2, true)
        }
        break
      case 0x020d:
        if (size >= 4) {
          state.viewportOrg.y = view.getInt16(p, true)
          state.viewportOrg.x = view.getInt16(p + 2, true)
        }
        break
      case 0x020e:
        if (size >= 4) {
          state.viewportExt.y = view.getInt16(p, true)
          state.viewportExt.x = view.getInt16(p + 2, true)
        }
        break
      case 0x0410:
      case 0x0412:
        if (size >= 8) {
          const yDenom = view.getInt16(p, true)
          const yNum = view.getInt16(p + 2, true)
          const xDenom = view.getInt16(p + 4, true)
          const xNum = view.getInt16(p + 6, true)
          if (xDenom !== 0 && yDenom !== 0) {
            const ext = fn === 0x0410 ? state.windowExt : state.viewportExt
            ext.x = Math.round((ext.x * xNum) / xDenom)
            ext.y = Math.round((ext.y * yNum) / yDenom)
          }
        }
        break
      case 0x0201:
        if (size >= 4) state.bkColor = colorRef(view.getUint32(p, true))
        break
      case 0x0209:
        if (size >= 4) state.textColor = colorRef(view.getUint32(p, true))
        break
      case 0x0102:
        if (size >= 2) state.bkMode = view.getUint16(p, true)
        break
      case 0x0106:
        if (size >= 2) state.polyFillMode = view.getUint16(p, true)
        break
      case 0x012e:
        if (size >= 2) state.textAlign = view.getUint16(p, true)
        break
      case 0x0214:
        if (size >= 4) state.position = { x: view.getInt16(p + 2, true), y: view.getInt16(p, true) }
        break
      case 0x0213:
        if (size >= 4) {
          const to = { x: view.getInt16(p + 2, true), y: view.getInt16(p, true) }
          drawPath([state.position, to], false)
          state.position = to
        }
        break
      case 0x0416:
        if (size >= 8) {
          const rect = readRectFields(p)
          const normal = { left: Math.min(rect.left, rect.right), top: Math.min(rect.top, rect.bottom), right: Math.max(rect.left, rect.right), bottom: Math.max(rect.top, rect.bottom) }
          state.clip = state.clip
            ? {
                left: Math.max(state.clip.left, normal.left),
                top: Math.max(state.clip.top, normal.top),
                right: Math.min(state.clip.right, normal.right),
                bottom: Math.min(state.clip.bottom, normal.bottom),
              }
            : normal
        }
        break
      case 0x02fa:
        if (size >= 10) {
          addObject({
            kind: 'pen',
            pen: {
              style: view.getUint16(p, true),
              width: view.getInt16(p + 2, true),
              color: colorRef(view.getUint32(p + 6, true)),
            },
          })
        }
        break
      case 0x02fc:
        if (size >= 8) {
          addObject({
            kind: 'brush',
            brush: { style: view.getUint16(p, true), color: colorRef(view.getUint32(p + 2, true)) },
          })
        }
        break
      case 0x02fb:
        if (size >= 50) {
          const faceBytes = bytes.subarray(p + 18, p + 50)
          let face = ''
          for (const byte of faceBytes) {
            if (byte === 0) break
            face += String.fromCharCode(byte)
          }
          addObject({
            kind: 'font',
            font: {
              height: view.getInt16(p, true),
              weight: view.getInt16(p + 8, true),
              italic: bytes[p + 10] !== 0,
              underline: bytes[p + 11] !== 0,
              strike: bytes[p + 12] !== 0,
              face: face || 'Arial',
            },
          })
        }
        break
      case 0x012d:
        if (size >= 2) selectObject(view.getUint16(p, true))
        break
      case 0x01f0:
        if (size >= 2) {
          const index = view.getUint16(p, true)
          if (index < objects.length) objects[index] = null
        }
        break
      case 0x0324:
      case 0x0325: {
        if (size < 2) break
        const count = view.getInt16(p, true)
        if (count < 2) break
        const points = readPoints(p, size, count)
        if (!points) return null
        drawPath(points, fn === 0x0324)
        break
      }
      case 0x0538: {
        if (size < 2) break
        const polygons = view.getInt16(p, true)
        if (polygons <= 0 || 2 + polygons * 2 > size) return null
        let at = p + 2 + polygons * 2
        const counts: number[] = []
        let total = 0
        for (let index = 0; index < polygons; index += 1) {
          const count = view.getInt16(p + 2 + index * 2, true)
          if (count < 0 || count > MAX_WORK) return null
          counts.push(count)
          total += count
        }
        spend(total)
        for (const count of counts) {
          if (at + count * 4 > p + size) return null
          const points: Point[] = []
          for (let index = 0; index < count; index += 1) {
            points.push({ x: view.getInt16(at + index * 4, true), y: view.getInt16(at + index * 4 + 2, true) })
          }
          at += count * 4
          drawPath(points, true)
        }
        break
      }
      case 0x041b:
        if (size >= 8) {
          const rect = readRectFields(p)
          drawRect({
            left: Math.min(rect.left, rect.right),
            top: Math.min(rect.top, rect.bottom),
            right: Math.max(rect.left, rect.right),
            bottom: Math.max(rect.top, rect.bottom),
          })
        }
        break
      case 0x0418:
        if (size >= 8) {
          const rect = readRectFields(p)
          drawEllipse({
            left: Math.min(rect.left, rect.right),
            top: Math.min(rect.top, rect.bottom),
            right: Math.max(rect.left, rect.right),
            bottom: Math.max(rect.top, rect.bottom),
          })
        }
        break
      case 0x061c:
        if (size >= 12) {
          const cornerHeight = view.getInt16(p, true)
          const cornerWidth = view.getInt16(p + 2, true)
          const rect = readRectFields(p + 4)
          drawRect(
            {
              left: Math.min(rect.left, rect.right),
              top: Math.min(rect.top, rect.bottom),
              right: Math.max(rect.left, rect.right),
              bottom: Math.max(rect.top, rect.bottom),
            },
            cornerWidth,
            cornerHeight,
          )
        }
        break
      case 0x041f:
        if (size >= 8) {
          const color = colorRef(view.getUint32(p, true))
          const x = view.getInt16(p + 6, true)
          const y = view.getInt16(p + 4, true)
          const point = mapPoint(x, y)
          addWork(point)
          push(`<rect x="${num(point.x)}" y="${num(point.y)}" width="1" height="1" fill="${color}"/>`)
        }
        break
      case 0x0521:
      case 0x0a32: {
        if (fn === 0x0521) {
          if (size < 2) break
          const length = view.getUint16(p, true)
          const padded = length + (length & 1)
          if (2 + padded + 4 > size) return null
          const text = decodeText(bytes.subarray(p + 2, p + 2 + length))
          const y = view.getInt16(p + 2 + padded, true)
          const x = view.getInt16(p + 2 + padded + 2, true)
          drawText(x, y, text)
        } else {
          if (size < 12) break
          const y = view.getInt16(p, true)
          const x = view.getInt16(p + 2, true)
          const length = view.getInt16(p + 4, true)
          if (length < 0 || length > 1_000_000) return null
          const options = view.getUint16(p + 6, true)
          let stringAt = 8
          if (options & 0x0001 || options & 0x0002) stringAt = 16
          if (stringAt + length > size) {
            stringAt = 8
            if (stringAt + length > size) return null
          }
          const text = decodeText(bytes.subarray(p + stringAt, p + stringAt + length))
          drawText(x, y, text)
        }
        break
      }
      case 0x0940:
      case 0x0b41:
      case 0x0f43:
      case 0x0d33: {
        let destHeight: number
        let destWidth: number
        let destX: number
        let destY: number
        let dibOffset: number
        if (fn === 0x0b41) {
          if (size < 20) break
          destHeight = view.getInt16(p + 12, true)
          destWidth = view.getInt16(p + 14, true)
          destY = view.getInt16(p + 16, true)
          destX = view.getInt16(p + 18, true)
          dibOffset = 20
        } else if (fn === 0x0940) {
          if (size < 16) break
          destHeight = view.getInt16(p + 8, true)
          destWidth = view.getInt16(p + 10, true)
          destY = view.getInt16(p + 12, true)
          destX = view.getInt16(p + 14, true)
          dibOffset = 16
        } else if (fn === 0x0f43) {
          if (size < 22) break
          destHeight = view.getInt16(p + 12, true)
          destWidth = view.getInt16(p + 14, true)
          destY = view.getInt16(p + 16, true)
          destX = view.getInt16(p + 18, true)
          dibOffset = 22
        } else {
          if (size < 18) break
          destHeight = view.getInt16(p + 10, true)
          destWidth = view.getInt16(p + 12, true)
          destY = view.getInt16(p + 14, true)
          destX = view.getInt16(p + 16, true)
          dibOffset = 18
        }
        if (dibOffset >= size) break
        const source = dibImage(bytes.subarray(p + dibOffset, p + size))
        if (source && destWidth !== 0 && destHeight !== 0) {
          const left = Math.min(destX, destX + destWidth)
          const top = Math.min(destY, destY + destHeight)
          drawImage(
            { left, top, right: left + Math.abs(destWidth), bottom: top + Math.abs(destHeight) },
            source,
          )
        }
        break
      }
      default:
        break
    }
    offset += words * 2
  }
  if (!sawEof) return null

  let box: Rect
  if (placeable) {
    box = { left: 0, top: 0, right: width, bottom: height }
  } else {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const point of diffPoints) {
      minX = Math.min(minX, point.x)
      minY = Math.min(minY, point.y)
      maxX = Math.max(maxX, point.x)
      maxY = Math.max(maxY, point.y)
    }
    for (const rect of diffRects) {
      minX = Math.min(minX, rect.left)
      minY = Math.min(minY, rect.top)
      maxX = Math.max(maxX, rect.right)
      maxY = Math.max(maxY, rect.bottom)
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      minX = 0
      minY = 0
      maxX = 1
      maxY = 1
    }
    if (maxX <= minX) maxX = minX + 1
    if (maxY <= minY) maxY = minY + 1
    box = { left: minX, top: minY, right: maxX, bottom: maxY }
  }
  const body = output.join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(box.left)} ${num(box.top)} ${num(
    box.right - box.left,
  )} ${num(box.bottom - box.top)}" width="${num(box.right - box.left)}" height="${num(
    box.bottom - box.top,
  )}">${clips.length ? `<defs>${clips.join('')}</defs>` : ''}${body}</svg>`
}

function colorRef(value: number): string {
  const raw = value >>> 0
  return `#${hex2(raw & 0xff)}${hex2((raw >>> 8) & 0xff)}${hex2((raw >>> 16) & 0xff)}`
}

function hex2(value: number): string {
  return value.toString(16).padStart(2, '0')
}

function num(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? '0' : String(rounded)
}

function decodeText(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) if (byte !== 0) text += String.fromCharCode(byte)
  return text
}

function stripControls(value: string): string {
  let out = ''
  for (const character of value) {
    const code = character.charCodeAt(0)
    if ((code >= 0x20 && code !== 0xfffe && code !== 0xffff) || code === 0x09 || code === 0x0a || code === 0x0d) {
      out += character
    }
  }
  return out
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

function base64Bytes(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x2000
  for (let at = 0; at < bytes.length; at += chunk) {
    binary += String.fromCharCode(...bytes.subarray(at, Math.min(bytes.length, at + chunk)))
  }
  return btoa(binary)
}

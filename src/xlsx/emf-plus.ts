/** Decode EMF+ extension records stored in EMF comment blocks. */

type Point = { x: number; y: number }
type Rect = { left: number; top: number; right: number; bottom: number }
type Xform = [number, number, number, number, number, number]
type Cmd = { op: 'M' | 'L' | 'C' | 'Z'; points: Point[] }

type Pen = { color: string | null; width: number; style: number }
type Font = { size: number; weight: number; italic: boolean; underline: boolean; strike: boolean; face: string }
type Brush = { color: string | null }
type PathObject = { commands: Cmd[] }
type ImageObject = { src: string | null }
type Object =
  | { kind: 'brush'; brush: Brush }
  | { kind: 'pen'; pen: Pen }
  | { kind: 'font'; font: Font }
  | { kind: 'path'; path: PathObject }
  | { kind: 'image'; image: ImageObject }
  | null

type Clip = { kind: 'rect'; rect: Rect } | { kind: 'path'; commands: Cmd[] } | null

type State = {
  world: Xform
  pageScale: number
  clip: Clip
  saved: Map<number, { world: Xform; pageScale: number; clip: Clip }>
}

type DibConverter = (
  header: Uint8Array,
  bits: Uint8Array,
  useAlpha: boolean,
  onPixels: (pixels: number) => void,
) => string | null

export type EmfPlusResult = { fragment: string; defs: string; drawing: boolean } | null

const IDENTITY: Xform = [1, 0, 0, 1, 0, 0]
const MAX_RECORDS = 1_000_000
const MAX_ELEMENTS = 50_000
const MAX_WORK = 1_000_000
const MAX_BITMAP_PIXELS = 2_000_000

class LimitReached extends Error {}

export function emfPlusToSvg(
  bytes: Uint8Array,
  bounds: Rect,
  dibToPng: DibConverter,
): EmfPlusResult {
  if (bytes.length === 0) return null
  try {
    return render(bytes, bounds, dibToPng)
  } catch (cause) {
    if (cause instanceof LimitReached) return null
    return null
  }
}

function render(bytes: Uint8Array, bounds: Rect, dibToPng: DibConverter): EmfPlusResult {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const objects: Object[] = new Array<Object>(64).fill(null)
  const state: State = {
    world: [...IDENTITY] as Xform,
    pageScale: 1,
    clip: null,
    saved: new Map(),
  }
  const output: string[] = []
  const defs: string[] = []
  const clipIds = new Map<string, number>()
  let clipCounter = 0
  let elementCount = 0
  let work = 0
  let bitmapPixels = 0
  let drawing = false
  const spend = (amount: number): void => {
    work += amount
    if (work > MAX_WORK) throw new LimitReached()
  }
  const mapPoint = (x: number, y: number): Point => {
    const w = state.world
    return {
      x: (w[0] * x + w[2] * y + w[4]) * state.pageScale,
      y: (w[1] * x + w[3] * y + w[5]) * state.pageScale,
    }
  }
  const scaleOf = (): number => {
    const w = state.world
    const sx = Math.hypot(w[0], w[1]) * Math.abs(state.pageScale)
    const sy = Math.hypot(w[2], w[3]) * Math.abs(state.pageScale)
    return Math.max(1e-6, (sx + sy) / 2)
  }
  const mapRect = (rect: Rect): Rect => {
    const a = mapPoint(rect.left, rect.top)
    const b = mapPoint(rect.right, rect.bottom)
    return {
      left: Math.min(a.x, b.x),
      top: Math.min(a.y, b.y),
      right: Math.max(a.x, b.x),
      bottom: Math.max(a.y, b.y),
    }
  }
  const clipIndex = (clip: NonNullable<Clip>): number => {
    let key: string
    if (clip.kind === 'rect') {
      key = `r:${clip.rect.left},${clip.rect.top},${clip.rect.right},${clip.rect.bottom}`
    } else {
      key = `p:${pathData(clip.commands, (p) => p, false)}`
    }
    const existing = clipIds.get(key)
    if (existing !== undefined) return existing
    clipCounter += 1
    clipIds.set(key, clipCounter)
    if (clip.kind === 'rect') {
      const r = clip.rect
      defs.push(
        `<clipPath id="ep-clip-${clipCounter}"><rect x="${num(r.left)}" y="${num(r.top)}" width="${num(
          r.right - r.left,
        )}" height="${num(r.bottom - r.top)}"/></clipPath>`,
      )
    } else {
      defs.push(
        `<clipPath id="ep-clip-${clipCounter}"><path d="${pathData(clip.commands, (p) => p, false)}"/></clipPath>`,
      )
    }
    return clipCounter
  }
  const clipAttr = (): string => {
    if (!state.clip) return ''
    if (state.clip.kind === 'rect') {
      const r = state.clip.rect
      if (r.right <= r.left || r.bottom <= r.top) return ' data-empty-clip="true"'
    }
    return ` clip-path="url(#ep-clip-${clipIndex(state.clip)})"`
  }
  const push = (content: string): void => {
    elementCount += 1
    if (elementCount > MAX_ELEMENTS) throw new LimitReached()
    const clip = clipAttr()
    if (clip.includes('empty-clip')) return
    output.push(clip ? `<g${clip}>${content}</g>` : content)
  }
  const pathData = (
    commands: Cmd[],
    transform: (point: Point) => Point,
    close: boolean,
  ): string =>
    commands
      .map((command) => {
        if (command.op === 'Z') return 'Z'
        return (
          command.op +
          command.points.map((point) => {
            const p = transform(point)
            return ` ${num(p.x)} ${num(p.y)}`
          }).join('')
        )
      })
      .join(' ') + (close ? ' Z' : '')

  const fillAttr = (color: string | null): string => color ?? 'none'
  const strokeAttrs = (pen: Pen | undefined): string => {
    if (!pen || !pen.color) return 'stroke="none"'
    const width = (pen.width > 0 ? pen.width : 1) * scaleOf()
    let dash = ''
    if (pen.style >= 1 && pen.style <= 4) {
      const pattern = pen.style === 1 ? [4, 2] : pen.style === 2 ? [1, 2] : pen.style === 3 ? [4, 2, 1, 2] : [4, 2, 1, 2, 1, 2]
      dash = ` stroke-dasharray="${pattern.map((value) => num(value * scaleOf())).join(' ')}"`
    }
    return `stroke="${pen.color}" stroke-width="${num(width)}" stroke-linejoin="round" stroke-linecap="round"${dash}`
  }
  const drawPolygon = (points: Point[], closed: boolean, fill: string | null, pen: Pen | undefined): void => {
    if (points.length < 2) return
    const mapped = points.map((point) => mapPoint(point.x, point.y))
    spend(mapped.length)
    const fillValue = closed ? fillAttr(fill) : 'none'
    const stroke = strokeAttrs(pen)
    if (fillValue === 'none' && stroke === 'stroke="none"') return
    const d =
      mapped.map((point, index) => `${index === 0 ? 'M' : 'L'}${num(point.x)} ${num(point.y)}`).join(' ') +
      (closed ? ' Z' : '')
    push(
      `<path d="${d}" fill="${fillValue}" ${stroke}${closed ? ' fill-rule="evenodd"' : ''}/>`,
    )
  }
  const drawRect = (rect: Rect, fill: string | null, pen?: Pen): void => {
    const r = mapRect(rect)
    if (r.right - r.left <= 0 || r.bottom - r.top <= 0) return
    const fillValue = fillAttr(fill)
    const stroke = pen ? strokeAttrs(pen) : 'stroke="none"'
    if (fillValue === 'none' && stroke === 'stroke="none"') return
    push(
      `<rect x="${num(r.left)}" y="${num(r.top)}" width="${num(r.right - r.left)}" height="${num(
        r.bottom - r.top,
      )}" fill="${fillValue}" ${stroke}/>`,
    )
  }
  const drawEllipse = (rect: Rect, fill: string | null, pen?: Pen): void => {
    const r = mapRect(rect)
    const width = r.right - r.left
    const height = r.bottom - r.top
    if (width <= 0 || height <= 0) return
    const fillValue = fillAttr(fill)
    const stroke = pen ? strokeAttrs(pen) : 'stroke="none"'
    if (fillValue === 'none' && stroke === 'stroke="none"') return
    push(
      `<ellipse cx="${num((r.left + r.right) / 2)}" cy="${num((r.top + r.bottom) / 2)}" rx="${num(
        width / 2,
      )}" ry="${num(height / 2)}" fill="${fillValue}" ${stroke}/>`,
    )
  }
  const drawCommands = (
    commands: Cmd[],
    fill: string | null,
    pen: Pen | undefined,
    close: boolean,
  ): void => {
    if (commands.length === 0) return
    const fillValue = fillAttr(fill)
    const stroke = pen ? strokeAttrs(pen) : 'stroke="none"'
    if (fillValue === 'none' && stroke === 'stroke="none"') return
    push(
      `<path d="${pathData(commands, (point) => mapPoint(point.x, point.y), close)}" fill="${fillValue}" ${stroke}${
        fillValue !== 'none' ? ' fill-rule="evenodd"' : ''
      }/>`,
    )
  }
  const drawText = (
    fontId: number,
    color: string | null,
    rect: Rect,
    text: string,
  ): void => {
    if (!text || !color) return
    const object = objects[fontId]
    const font = object?.kind === 'font' ? object.font : { size: 12, weight: 400, italic: false, underline: false, strike: false, face: 'Arial' }
    const p = mapPoint(rect.left, rect.top)
    spend(text.length)
    const size = font.size * scaleOf()
    push(
      `<text x="${num(p.x)}" y="${num(p.y + size)}" font-family="${escapeAttr(font.face)}, sans-serif" font-size="${num(
        size,
      )}" font-weight="${font.weight >= 700 ? '700' : '400'}" font-style="${
        font.italic ? 'italic' : 'normal'
      }" text-decoration="${[font.underline ? 'underline' : '', font.strike ? 'line-through' : '']
        .filter(Boolean)
        .join(' ') || 'none'}" fill="${color}">${escapeText(text)}</text>`,
    )
  }
  const brushColor = (brushId: number, inline: boolean, parentData?: DataView, at?: number): string | null => {
    if (inline) return parentData && at !== undefined ? argbColor(parentData.getUint32(at, true)) : null
    const object = objects[brushId]
    return object?.kind === 'brush' ? object.brush.color : null
  }

  const parsePath = (objectData: DataView, length: number): PathObject | null => {
    if (length < 12) return null
    const count = objectData.getUint32(4, true)
    const flags = objectData.getUint32(8, true)
    if (count < 1 || count > MAX_WORK) return null
    if ((flags & 0x800) !== 0) return null
    const compressed = (flags & 0x4000) !== 0
    const pointSize = compressed ? 4 : 8
    const typesAt = 12 + count * pointSize
    if (typesAt + count > length) return null
    spend(count)
    const points: Point[] = []
    for (let index = 0; index < count; index += 1) {
      const at = 12 + index * pointSize
      points.push(
        compressed
          ? { x: objectData.getInt16(at, true), y: objectData.getInt16(at + 2, true) }
          : { x: objectData.getFloat32(at, true), y: objectData.getFloat32(at + 4, true) },
      )
    }
    const commands: Cmd[] = []
    let bezier: Point[] = []
    const flush = (): void => {
      if (bezier.length === 3) commands.push({ op: 'C', points: bezier })
      bezier = []
    }
    for (let index = 0; index < count; index += 1) {
      const type = objectData.getUint8(typesAt + index)
      const kind = type & 0x07
      const point = points[index]!
      if (kind === 3) {
        bezier.push(point)
        if (bezier.length === 3) flush()
      } else {
        flush()
        if (kind === 0 || index === 0) commands.push({ op: 'M', points: [point] })
        else commands.push({ op: 'L', points: [point] })
      }
      if ((type & 0x80) !== 0) {
        flush()
        commands.push({ op: 'Z', points: [] })
      }
    }
    flush()
    return { commands }
  }

  const parseBrush = (data: DataView, length: number): Brush | null => {
    if (length < 8) return null
    const type = data.getUint32(4, true)
    if (type === 0 && length >= 12) return { color: argbColor(data.getUint32(8, true)) }
    if (type === 1 && length >= 20) return { color: argbColor(data.getUint32(16, true)) }
    if (type === 4 && length >= 40) return { color: argbColor(data.getUint32(32, true)) }
    if (type === 3 && length >= 20) return { color: argbColor(data.getUint32(16, true)) }
    return null
  }
  const parsePen = (data: DataView, length: number): Pen | null => {
    if (length < 24) return null
    const flags = data.getUint32(8, true)
    const width = data.getFloat32(16, true)
    let at = 20
    let style = 0
    if ((flags & 0x1) !== 0) at += 24
    if ((flags & 0x2) !== 0) at += 4
    if ((flags & 0x4) !== 0) at += 4
    if ((flags & 0x8) !== 0) at += 4
    if ((flags & 0x10) !== 0) at += 4
    if ((flags & 0x20) !== 0) {
      if (at + 4 > length) return null
      style = data.getUint32(at, true)
      at += 4
    }
    if ((flags & 0x40) !== 0) at += 4
    if ((flags & 0x80) !== 0) at += 4
    if ((flags & 0x100) !== 0) {
      if (at + 4 > length) return null
      const count = data.getUint32(at, true)
      at += 4 + count * 4
    }
    if ((flags & 0x200) !== 0) at += 4
    if ((flags & 0x400) !== 0) {
      if (at + 4 > length) return null
      const count = data.getUint32(at, true)
      at += 4 + count * 4
    }
    if ((flags & 0x800) !== 0) {
      if (at + 4 > length) return null
      at += 4 + data.getUint32(at, true)
    }
    if ((flags & 0x1000) !== 0) {
      if (at + 4 > length) return null
      at += 4 + data.getUint32(at, true)
    }
    if (at + 12 > length) return null
    const brushType = data.getUint32(at + 4, true)
    const color = brushType === 0 ? argbColor(data.getUint32(at + 8, true)) : null
    return { color, width: Number.isFinite(width) ? width : 1, style }
  }
  const parseFont = (data: DataView, length: number): Font | null => {
    if (length < 24) return null
    const emSize = data.getFloat32(4, true)
    const unit = data.getUint32(8, true)
    const flags = data.getUint32(12, true)
    const chars = data.getUint32(20, true)
    if (chars > 256 || 24 + chars * 2 > length) return null
    let face = ''
    for (let index = 0; index < chars; index += 1) {
      face += String.fromCharCode(data.getUint16(24 + index * 2, true))
    }
    const size = Number.isFinite(emSize) && emSize > 0 ? (unit === 3 ? (emSize * 96) / 72 : emSize) : 12
    return {
      size,
      weight: (flags & 0x1) !== 0 ? 700 : 400,
      italic: (flags & 0x2) !== 0,
      underline: (flags & 0x4) !== 0,
      strike: (flags & 0x8) !== 0,
      face: face || 'Arial',
    }
  }
  const parseImage = (data: DataView, bytesData: Uint8Array, length: number): ImageObject | null => {
    if (length < 28) return null
    const type = data.getUint32(4, true)
    if (type !== 1) return null
    const dataType = data.getUint32(24, true)
    if (dataType === 1) {
      const compressed = bytesData.subarray(28)
      if (compressed.length >= 8 && compressed[0] === 0x89 && compressed[1] === 0x50 && compressed[2] === 0x4e && compressed[3] === 0x47) {
        return { src: `data:image/png;base64,${base64Bytes(compressed)}` }
      }
      if (compressed.length >= 3 && compressed[0] === 0xff && compressed[1] === 0xd8 && compressed[2] === 0xff) {
        return { src: `data:image/jpeg;base64,${base64Bytes(compressed)}` }
      }
      return null
    }
    if (dataType !== 0 || length < 28) return null
    const width = data.getInt32(8, true)
    const height = data.getInt32(12, true)
    const stride = data.getInt32(16, true)
    const pixelFormat = data.getUint32(20, true)
    const bitsPerPixel = (pixelFormat >> 8) & 0xff
    if (width <= 0 || height <= 0 || ![24, 32].includes(bitsPerPixel)) return null
    const rowBytes = Math.floor((width * bitsPerPixel + 31) / 32) * 4
    if (Math.abs(stride) * height > length - 28) return null
    const header = new Uint8Array(40)
    const hv = new DataView(header.buffer)
    hv.setUint32(0, 40, true)
    hv.setInt32(4, width, true)
    hv.setInt32(8, height, true)
    hv.setUint16(12, 1, true)
    hv.setUint16(14, bitsPerPixel, true)
    hv.setUint32(16, 0, true)
    const bits = bytesData.subarray(28, 28 + rowBytes * height)
    const useAlpha = (pixelFormat & 0x40000) !== 0
    const src = dibToPng(header, bits, useAlpha, (pixels) => {
      bitmapPixels += pixels
      if (bitmapPixels > MAX_BITMAP_PIXELS) throw new LimitReached()
    })
    return src ? { src } : null
  }

  const applyWorld = (next: Xform, post: boolean): void => {
    const w = state.world
    state.world = post ? multiply(next, w) : multiply(w, next)
  }
  const rotateMatrix = (degrees: number): Xform => {
    const rad = (degrees * Math.PI) / 180
    const c = Math.cos(rad)
    const s = Math.sin(rad)
    return [c, s, -s, c, 0, 0]
  }
  const save = (index: number): void => {
    if (state.saved.size >= 10_000) throw new LimitReached()
    state.saved.set(index, {
      world: [...state.world] as Xform,
      pageScale: state.pageScale,
      clip: cloneClip(state.clip),
    })
  }
  const restore = (index: number): void => {
    const saved = state.saved.get(index) ?? [...state.saved.values()].at(-1)
    if (!saved) return
    state.world = [...saved.world] as Xform
    state.pageScale = saved.pageScale
    state.clip = cloneClip(saved.clip)
  }
  const setClipRect = (rect: Rect): void => {
    state.clip = { kind: 'rect', rect: mapRect(rect) }
  }
  const parsePointList = (
    data: DataView,
    at: number,
    count: number,
    flags: number,
    end: number,
  ): Point[] | null => {
    if (count < 0 || count > MAX_WORK) return null
    if ((flags & 0x0800) !== 0) return null
    const compressed = (flags & 0x4000) !== 0
    const stride = compressed ? 4 : 8
    if (at + count * stride > end) return null
    spend(count)
    const points: Point[] = []
    for (let index = 0; index < count; index += 1) {
      const p = at + index * stride
      points.push(
        compressed
          ? { x: data.getInt16(p, true), y: data.getInt16(p + 2, true) }
          : { x: data.getFloat32(p, true), y: data.getFloat32(p + 4, true) },
      )
    }
    return points
  }
  const parseRect = (data: DataView, at: number, compressed: boolean): Rect | null => {
    if (compressed) {
      if (at + 8 > data.byteLength) return null
      const x = data.getInt16(at, true)
      const y = data.getInt16(at + 2, true)
      const width = data.getInt16(at + 4, true)
      const height = data.getInt16(at + 6, true)
      return { left: x, top: y, right: x + width, bottom: y + height }
    }
    if (at + 16 > data.byteLength) return null
    const x = data.getFloat32(at, true)
    const y = data.getFloat32(at + 4, true)
    const width = data.getFloat32(at + 8, true)
    const height = data.getFloat32(at + 12, true)
    if (![x, y, width, height].every(Number.isFinite)) return null
    return { left: x, top: y, right: x + width, bottom: y + height }
  }

  let offset = 0
  let count = 0
  let sawHeader = false
  while (offset + 12 <= bytes.length) {
    count += 1
    if (count > MAX_RECORDS) return null
    spend(1)
    const type = view.getUint16(offset, true)
    const flags = view.getUint16(offset + 2, true)
    const size = view.getUint32(offset + 4, true)
    const dataSize = view.getUint32(offset + 8, true)
    if (size < 12 || size % 4 !== 0 || offset + size > bytes.length || dataSize > size - 12) {
      return null
    }
    const dataAt = offset + 12
    const data = new DataView(bytes.buffer, bytes.byteOffset + dataAt, dataSize)
    const objectData = bytes.subarray(dataAt, dataAt + dataSize)
    switch (type) {
      case 0x4001:
        if (dataSize < 16) return null
        sawHeader = true
        break
      case 0x4002:
        offset = bytes.length
        continue
      case 0x4003:
      case 0x4004:
        break
      case 0x4008: {
        if ((flags & 0x8000) !== 0) break
        const objectType = (flags >> 8) & 0x7f
        const objectId = flags & 0xff
        if (objectId >= 64) break
        if (objectType === 1) {
          const parsed = parseBrush(data, dataSize)
          if (parsed) objects[objectId] = { kind: 'brush', brush: parsed }
        } else if (objectType === 2) {
          const parsed = parsePen(data, dataSize)
          if (parsed) objects[objectId] = { kind: 'pen', pen: parsed }
        } else if (objectType === 3) {
          const parsed = parsePath(data, dataSize)
          if (parsed) objects[objectId] = { kind: 'path', path: parsed }
        } else if (objectType === 5) {
          const parsed = parseImage(data, objectData, dataSize)
          if (parsed) objects[objectId] = { kind: 'image', image: parsed }
        } else if (objectType === 6) {
          const parsed = parseFont(data, dataSize)
          if (parsed) objects[objectId] = { kind: 'font', font: parsed }
        }
        break
      }
      case 0x4009:
        if (dataSize >= 4) {
          drawing = true
          const color = argbColor(data.getUint32(0, true))
          if (color) drawRect(bounds, color)
        }
        break
      case 0x400a: {
        if (dataSize < 8) return null
        const brushId = data.getUint32(0, true)
        const rectCount = data.getUint32(4, true)
        if (rectCount > MAX_WORK) return null
        const compressed = (flags & 0x4000) !== 0
        const stride = compressed ? 8 : 16
        if (8 + rectCount * stride > dataSize) return null
        const color = brushColor(brushId, (flags & 0x8000) !== 0, data, 0)
        drawing = true
        for (let index = 0; index < rectCount; index += 1) {
          const rect = parseRect(data, 8 + index * stride, compressed)
          if (!rect) return null
          drawRect(rect, color)
        }
        break
      }
      case 0x400b: {
        if (dataSize < 4) return null
        const rectCount = data.getUint32(0, true)
        if (rectCount > MAX_WORK) return null
        const compressed = (flags & 0x4000) !== 0
        const stride = compressed ? 8 : 16
        if (4 + rectCount * stride > dataSize) return null
        const object = objects[flags & 0xff]
        const pen = object?.kind === 'pen' ? object.pen : undefined
        drawing = true
        for (let index = 0; index < rectCount; index += 1) {
          const rect = parseRect(data, 4 + index * stride, compressed)
          if (!rect) return null
          drawRect(rect, null, pen)
        }
        break
      }
      case 0x400c: {
        if (dataSize < 8) return null
        const brushId = data.getUint32(0, true)
        const pointCount = data.getUint32(4, true)
        const points = parsePointList(data, 8, pointCount, flags, dataSize)
        if (!points) return null
        const color = brushColor(brushId, (flags & 0x8000) !== 0, data, 0)
        drawing = true
        drawPolygon(points, true, color, undefined)
        break
      }
      case 0x400d: {
        if (dataSize < 4) return null
        const pointCount = data.getUint32(0, true)
        const points = parsePointList(data, 4, pointCount, flags, dataSize)
        if (!points) return null
        const object = objects[flags & 0xff]
        const pen = object?.kind === 'pen' ? object.pen : undefined
        drawing = true
        drawPolygon(points, (flags & 0x2000) !== 0, null, pen)
        break
      }
      case 0x400e: {
        if (dataSize < 12) return null
        const brushId = data.getUint32(0, true)
        const rect = parseRect(data, 4, (flags & 0x4000) !== 0)
        if (!rect) return null
        const color = brushColor(brushId, (flags & 0x8000) !== 0, data, 0)
        drawing = true
        drawEllipse(rect, color)
        break
      }
      case 0x400f: {
        const rect = parseRect(data, 0, (flags & 0x4000) !== 0)
        if (!rect) return null
        const object = objects[flags & 0xff]
        const pen = object?.kind === 'pen' ? object.pen : undefined
        drawing = true
        drawEllipse(rect, null, pen)
        break
      }
      case 0x4014:
      case 0x4015: {
        if (dataSize < 4) return null
        const pathObject = objects[flags & 0xff]
        if (pathObject?.kind !== 'path') break
        const id = data.getUint32(0, true)
        if (type === 0x4014) {
          const color = brushColor(id, (flags & 0x8000) !== 0, data, 0)
          drawing = true
          drawCommands(pathObject.path.commands, color, undefined, true)
        } else {
          const penObject = objects[id]
          drawing = true
          drawCommands(pathObject.path.commands, null, penObject?.kind === 'pen' ? penObject.pen : undefined, false)
        }
        break
      }
      case 0x4037: {
        if (dataSize < 8) return null
        const pathObject = objects[flags & 0xff]
        if (pathObject?.kind !== 'path') break
        const penObject = objects[data.getUint32(0, true)]
        const color = brushColor(data.getUint32(4, true), (flags & 0x8000) !== 0, data, 4)
        drawing = true
        drawCommands(
          pathObject.path.commands,
          color,
          penObject?.kind === 'pen' ? penObject.pen : undefined,
          true,
        )
        break
      }
      case 0x401a: {
        if (dataSize < 32) return null
        const imageObject = objects[flags & 0xff]
        if (imageObject?.kind !== 'image' || !imageObject.image.src) break
        const rect = parseRect(data, 24, (flags & 0x4000) !== 0)
        if (!rect) return null
        const r = mapRect(rect)
        drawing = true
        if (r.right > r.left && r.bottom > r.top) {
          push(
            `<image x="${num(r.left)}" y="${num(r.top)}" width="${num(r.right - r.left)}" height="${num(
              r.bottom - r.top,
            )}" preserveAspectRatio="none" href="${imageObject.image.src}"/>`,
          )
        }
        break
      }
      case 0x401c: {
        if (dataSize < 28) return null
        const brushId = data.getUint32(0, true)
        const length = data.getUint32(8, true)
        if (length > 1_000_000 || 28 + length * 2 > dataSize) return null
        const rect = parseRect(data, 12, false)
        if (!rect) return null
        let text = ''
        for (let index = 0; index < length; index += 1) {
          text += String.fromCharCode(data.getUint16(28 + index * 2, true))
        }
        const color = brushColor(brushId, (flags & 0x8000) !== 0, data, 0)
        drawing = true
        drawText(flags & 0xff, color, rect, text)
        break
      }
      case 0x4025:
        if (dataSize >= 4) save(data.getUint32(0, true))
        break
      case 0x4026:
        if (dataSize >= 4) restore(data.getUint32(0, true))
        break
      case 0x402a:
        if (dataSize >= 24) {
          state.world = [
            data.getFloat32(0, true),
            data.getFloat32(4, true),
            data.getFloat32(8, true),
            data.getFloat32(12, true),
            data.getFloat32(16, true),
            data.getFloat32(20, true),
          ]
        }
        break
      case 0x402b:
        state.world = [...IDENTITY] as Xform
        break
      case 0x402c:
        if (dataSize >= 24) {
          const next: Xform = [
            data.getFloat32(0, true),
            data.getFloat32(4, true),
            data.getFloat32(8, true),
            data.getFloat32(12, true),
            data.getFloat32(16, true),
            data.getFloat32(20, true),
          ]
          applyWorld(next, (flags & 0x2000) !== 0)
        }
        break
      case 0x402d:
        if (dataSize >= 8) {
          applyWorld([1, 0, 0, 1, data.getFloat32(0, true), data.getFloat32(4, true)], (flags & 0x2000) !== 0)
        }
        break
      case 0x402e:
        if (dataSize >= 8) {
          const sx = data.getFloat32(0, true)
          const sy = data.getFloat32(4, true)
          applyWorld([sx, 0, 0, sy, 0, 0], (flags & 0x2000) !== 0)
        }
        break
      case 0x402f:
        if (dataSize >= 4) {
          applyWorld(rotateMatrix(data.getFloat32(0, true)), (flags & 0x2000) !== 0)
        }
        break
      case 0x4030:
        if (dataSize >= 4) {
          const page = data.getFloat32(0, true)
          state.pageScale = Number.isFinite(page) && page !== 0 ? page : 1
        }
        break
      case 0x4031:
        state.clip = null
        break
      case 0x4032: {
        const rect = parseRect(data, 0, false)
        if (rect) setClipRect(rect)
        break
      }
      case 0x4033: {
        const object = objects[flags & 0xff]
        if (object?.kind === 'path') state.clip = { kind: 'path', commands: object.path.commands }
        break
      }
      case 0x4035:
        if (dataSize >= 8 && state.clip?.kind === 'rect') {
          const dx = data.getFloat32(0, true)
          const dy = data.getFloat32(4, true)
          state.clip = {
            kind: 'rect',
            rect: {
              left: state.clip.rect.left + dx,
              top: state.clip.rect.top + dy,
              right: state.clip.rect.right + dx,
              bottom: state.clip.rect.bottom + dy,
            },
          }
        }
        break
      default:
        break
    }
    offset += size
  }
  if (!sawHeader) return null
  return { fragment: output.join(''), defs: defs.join(''), drawing }
}

function cloneClip(clip: Clip): Clip {
  if (!clip) return null
  if (clip.kind === 'rect') return { kind: 'rect', rect: { ...clip.rect } }
  return { kind: 'path', commands: clip.commands }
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

function argbColor(value: number): string | null {
  const raw = value >>> 0
  const alpha = (raw >>> 24) & 0xff
  if (alpha === 0) return null
  const red = (raw >>> 16) & 0xff
  const green = (raw >>> 8) & 0xff
  const blue = raw & 0xff
  if (alpha === 0xff) return `#${hex2(red)}${hex2(green)}${hex2(blue)}`
  return `rgba(${red}, ${green}, ${blue}, ${Math.round((alpha / 255) * 1000) / 1000})`
}

function hex2(value: number): string {
  return value.toString(16).padStart(2, '0')
}

function num(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? '0' : String(rounded)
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

import { concat, u16, u32 } from './biff-builder'

/** Minimal EMF record stream builders for decoder and picture-reader tests. */

export type EmfBounds = { left: number; top: number; right: number; bottom: number }
export type EmfPoint = { x: number; y: number }

export function emfRecord(type: number, payload: number[] = []): Uint8Array {
  return Uint8Array.from([...u32(type), ...u32(8 + payload.length), ...payload])
}

export function emfColor(red: number, green: number, blue: number): number {
  return (red & 0xff) | ((green & 0xff) << 8) | ((blue & 0xff) << 16)
}

export function buildEmf(bounds: EmfBounds, records: Uint8Array[]): Uint8Array {
  const eof = emfRecord(14, [0, 0, 0, 0, ...u32(16), ...u32(20), 0, 0, 0, 0])
  const all = [...records, eof]
  const header = new Uint8Array(88)
  const view = new DataView(header.buffer)
  view.setUint32(0, 1, true)
  view.setUint32(4, 88, true)
  view.setInt32(8, bounds.left, true)
  view.setInt32(12, bounds.top, true)
  view.setInt32(16, bounds.right, true)
  view.setInt32(20, bounds.bottom, true)
  view.setInt32(24, bounds.left * 100, true)
  view.setInt32(28, bounds.top * 100, true)
  view.setInt32(32, bounds.right * 100, true)
  view.setInt32(36, bounds.bottom * 100, true)
  view.setUint32(40, 0x464d4520, true)
  view.setUint32(44, 0x10000, true)
  view.setUint32(48, 88 + all.reduce((sum, record) => sum + record.length, 0), true)
  view.setUint32(52, all.length + 1, true)
  view.setUint16(56, 1, true)
  view.setUint32(72, 100, true)
  view.setUint32(76, 100, true)
  return concat([header, ...all])
}

export const setMapMode = (mode: number) => emfRecord(17, u32(mode))
export const setWindowExt = (x: number, y: number) => emfRecord(9, [...u32(x), ...u32(y)])
export const setWindowOrg = (x: number, y: number) => emfRecord(10, [...u32(x), ...u32(y)])
export const setViewportExt = (x: number, y: number) => emfRecord(11, [...u32(x), ...u32(y)])
export const setViewportOrg = (x: number, y: number) => emfRecord(12, [...u32(x), ...u32(y)])
export const setBkMode = (mode: number) => emfRecord(18, u32(mode))
export const setPolyFillMode = (mode: number) => emfRecord(19, u32(mode))
export const setTextAlign = (mode: number) => emfRecord(22, u32(mode))
export const setTextColor = (color: number) => emfRecord(24, u32(color))
export const setBkColor = (color: number) => emfRecord(25, u32(color))
export const selectObject = (handle: number) => emfRecord(37, u32(handle))
export const deleteObject = (handle: number) => emfRecord(40, u32(handle))
export const saveDc = () => emfRecord(33)
export const restoreDc = (relative: number) => emfRecord(34, u32(relative))

export function setWorldTransform(
  m11: number,
  m12: number,
  m21: number,
  m22: number,
  dx: number,
  dy: number,
): Uint8Array {
  const values = [m11, m12, m21, m22, dx, dy]
  const payload: number[] = []
  for (const value of values) {
    const bytes = new Uint8Array(4)
    new DataView(bytes.buffer).setFloat32(0, value, true)
    payload.push(...bytes)
  }
  return emfRecord(35, payload)
}

export function createBrushIndirect(handle: number, color: number, style = 0): Uint8Array {
  return emfRecord(39, [...u32(handle), ...u32(style), ...u32(color), ...u32(0)])
}

export function createPenIndirect(handle: number, color: number, style = 0, width = 1): Uint8Array {
  return emfRecord(38, [...u32(handle), ...u32(style), ...u32(width), ...u32(0), ...u32(color)])
}

export function extCreatePen(
  handle: number,
  color: number,
  width: number,
  penStyle = 0,
  extra: number[] = [],
): Uint8Array {
  return emfRecord(95, [
    ...u32(handle),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(penStyle),
    ...u32(width),
    ...u32(0),
    ...u32(color),
    ...u32(0),
    ...u32(0),
    ...extra,
  ])
}

export function createFont(
  handle: number,
  options: {
    height?: number
    weight?: number
    italic?: boolean
    underline?: boolean
    strike?: boolean
    face?: string
  } = {},
): Uint8Array {
  const face = options.face ?? 'Arial'
  const data = new Uint8Array(104)
  const view = new DataView(data.buffer)
  view.setUint32(0, 82, true)
  view.setUint32(4, 104, true)
  view.setUint32(8, handle, true)
  view.setInt32(12, options.height ?? -12, true)
  view.setInt32(28, options.weight ?? 400, true)
  data[32] = options.italic ? 1 : 0
  data[33] = options.underline ? 1 : 0
  data[34] = options.strike ? 1 : 0
  for (let index = 0; index < Math.min(31, face.length); index += 1) {
    view.setUint16(40 + index * 2, face.charCodeAt(index), true)
  }
  return data
}

export function rectangle(left: number, top: number, right: number, bottom: number): Uint8Array {
  return emfRecord(43, [...u32(left), ...u32(top), ...u32(right), ...u32(bottom)])
}

export function ellipse(left: number, top: number, right: number, bottom: number): Uint8Array {
  return emfRecord(42, [...u32(left), ...u32(top), ...u32(right), ...u32(bottom)])
}

export function roundRect(
  left: number,
  top: number,
  right: number,
  bottom: number,
  cornerWidth: number,
  cornerHeight: number,
): Uint8Array {
  return emfRecord(44, [
    ...u32(left),
    ...u32(top),
    ...u32(right),
    ...u32(bottom),
    ...u32(cornerWidth),
    ...u32(cornerHeight),
  ])
}

export function polygon16(points: EmfPoint[]): Uint8Array {
  return emfRecord(86, [
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(points.length),
    ...points.flatMap((point) => [...u16(point.x & 0xffff), ...u16(point.y & 0xffff)]),
  ])
}

export function polyline16(points: EmfPoint[]): Uint8Array {
  return emfRecord(87, [
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(points.length),
    ...points.flatMap((point) => [...u16(point.x & 0xffff), ...u16(point.y & 0xffff)]),
  ])
}

export function moveToEx(x: number, y: number): Uint8Array {
  return emfRecord(27, [...u32(x), ...u32(y)])
}

export function lineTo(x: number, y: number): Uint8Array {
  return emfRecord(54, [...u32(x), ...u32(y)])
}

export const beginPath = () => emfRecord(59)
export const endPath = () => emfRecord(60)
export const closeFigure = () => emfRecord(61)
export const fillPath = () => emfRecord(62)
export const strokeAndFillPath = () => emfRecord(63)
export const strokePath = () => emfRecord(64)
export const abortPath = () => emfRecord(68)

export function intersectClipRect(left: number, top: number, right: number, bottom: number): Uint8Array {
  return emfRecord(30, [...u32(left), ...u32(top), ...u32(right), ...u32(bottom)])
}

export function clearClipRegion(): Uint8Array {
  return emfRecord(75, [...u32(0), ...u32(5)])
}

export function selectClipRect(left: number, top: number, right: number, bottom: number): Uint8Array {
  return emfRecord(75, [
    ...u32(48),
    ...u32(5),
    ...u32(32),
    ...u32(1),
    ...u32(1),
    ...u32(16),
    ...u32(left),
    ...u32(top),
    ...u32(right),
    ...u32(bottom),
    ...u32(left),
    ...u32(top),
    ...u32(right),
    ...u32(bottom),
  ])
}

export function extTextOut(
  reference: EmfPoint,
  text: string,
  options: { unicode?: boolean; format?: number; rect?: EmfBounds } = {},
): Uint8Array {
  const unicode = options.unicode ?? true
  const encoded = unicode
    ? [...text].flatMap((character) => u16(character.charCodeAt(0)))
    : [...text].map((character) => character.charCodeAt(0) & 0xff)
  const offset = 76
  const padded = encoded.length % 4 === 0 ? encoded : [...encoded, ...new Array(4 - (encoded.length % 4)).fill(0)]
  const rect = options.rect ?? { left: 0, top: 0, right: 0, bottom: 0 }
  const payload = [
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(1),
    ...[0, 0, 128, 63],
    ...[0, 0, 128, 63],
    ...u32(reference.x),
    ...u32(reference.y),
    ...u32([...text].length),
    ...u32(offset),
    ...u32(options.format ?? 0),
    ...u32(rect.left),
    ...u32(rect.top),
    ...u32(rect.right),
    ...u32(rect.bottom),
    ...u32(0),
    ...padded,
  ]
  return emfRecord(unicode ? 84 : 83, payload)
}

export function stretchDibits(
  destination: EmfBounds,
  header: Uint8Array,
  bits: Uint8Array,
): Uint8Array {
  const fixed = 80
  const offBmi = fixed
  const offBits = offBmi + header.length
  const rect = destination
  return emfRecord(81, [
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(0),
    ...u32(rect.left),
    ...u32(rect.top),
    ...u32(0),
    ...u32(0),
    ...u32(Math.abs(rect.right - rect.left)),
    ...u32(Math.abs(rect.bottom - rect.top)),
    ...u32(offBmi),
    ...u32(header.length),
    ...u32(offBits),
    ...u32(bits.length),
    ...u32(0),
    ...u32(0x00cc0020),
    ...u32(Math.abs(rect.right - rect.left)),
    ...u32(Math.abs(rect.bottom - rect.top)),
    ...header,
    ...bits,
  ])
}

export function emfPlusRecord(type: number, flags: number, data: number[] = []): Uint8Array {
  const length = Math.ceil(data.length / 4) * 4
  const padded = [...data, ...new Array<number>(length - data.length).fill(0)]
  return Uint8Array.from([...u16(type), ...u16(flags), ...u32(12 + length), ...u32(length), ...padded])
}

export function emfPlusComment(records: Uint8Array[]): Uint8Array {
  const body = concat(records)
  return emfRecord(70, [...u32(4 + body.length), 0x45, 0x4d, 0x46, 0x2b, ...body])
}

export function emfPlusColor(red: number, green: number, blue: number, alpha = 255): number {
  return ((alpha << 24) | (red << 16) | (green << 8) | blue) >>> 0
}

function floatBytes(value: number): number[] {
  const bytes = new Uint8Array(4)
  new DataView(bytes.buffer).setFloat32(0, value, true)
  return [...bytes]
}

function pointBytes(points: EmfPoint[], compressed: boolean): number[] {
  return points.flatMap((point) =>
    compressed
      ? [...u16(point.x & 0xffff), ...u16(point.y & 0xffff)]
      : [...floatBytes(point.x), ...floatBytes(point.y)],
  )
}

function rectData(rect: EmfBounds, compressed: boolean): number[] {
  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  return compressed
    ? [...u16(rect.left & 0xffff), ...u16(rect.top & 0xffff), ...u16(width & 0xffff), ...u16(height & 0xffff)]
    : [...floatBytes(rect.left), ...floatBytes(rect.top), ...floatBytes(width), ...floatBytes(height)]
}

export const emfPlusHeader = () =>
  emfPlusRecord(0x4001, 1, [...u32(0xdbc01002), ...u32(1), ...u32(96), ...u32(96)])
export const emfPlusEnd = () => emfPlusRecord(0x4002, 0)
export const emfPlusGetDC = () => emfPlusRecord(0x4004, 0)

export function emfPlusBrushObject(id: number, color: number): Uint8Array {
  return emfPlusRecord(0x4008, (1 << 8) | (id & 0xff), [...u32(0xdbc01002), ...u32(0), ...u32(color)])
}

export function emfPlusPenObject(id: number, color: number, width = 1, style = 0): Uint8Array {
  const flags = style !== 0 ? 0x20 : 0
  return emfPlusRecord(0x4008, (2 << 8) | (id & 0xff), [
    ...u32(0xdbc01002),
    ...u32(0),
    ...u32(flags),
    ...u32(2),
    ...floatBytes(width),
    ...(style !== 0 ? u32(style) : []),
    ...u32(0xdbc01002),
    ...u32(0),
    ...u32(color),
  ])
}

export function emfPlusFontObject(
  id: number,
  size: number,
  options: { weight?: number; italic?: boolean; underline?: boolean; strike?: boolean; face?: string } = {},
): Uint8Array {
  const face = options.face ?? 'Arial'
  const style =
    ((options.weight ?? 400) >= 700 ? 1 : 0) |
    (options.italic ? 2 : 0) |
    (options.underline ? 4 : 0) |
    (options.strike ? 8 : 0)
  const family = [...face].flatMap((character) => u16(character.charCodeAt(0)))
  return emfPlusRecord(0x4008, (6 << 8) | (id & 0xff), [
    ...u32(0xdbc01002),
    ...floatBytes(size),
    ...u32(2),
    ...u32(style),
    ...u32(0),
    ...u32(face.length),
    ...family,
  ])
}

export function emfPlusClear(color: number): Uint8Array {
  return emfPlusRecord(0x4009, 0, u32(color))
}

export function emfPlusFillPolygon(
  brushId: number,
  points: EmfPoint[],
  options: { inline?: boolean; compressed?: boolean } = {},
): Uint8Array {
  const flags = (options.inline ? 0x8000 : 0) | (options.compressed ? 0x4000 : 0)
  return emfPlusRecord(0x400c, flags, [
    ...u32(brushId),
    ...u32(points.length),
    ...pointBytes(points, options.compressed ?? false),
  ])
}

export function emfPlusDrawLines(
  penId: number,
  points: EmfPoint[],
  options: { compressed?: boolean; closed?: boolean } = {},
): Uint8Array {
  const flags =
    (options.compressed ? 0x4000 : 0) | (options.closed ? 0x2000 : 0) | (penId & 0xff)
  return emfPlusRecord(0x400d, flags, [
    ...u32(points.length),
    ...pointBytes(points, options.compressed ?? false),
  ])
}

export function emfPlusFillRects(
  brushId: number,
  rects: EmfBounds[],
  options: { inline?: boolean; compressed?: boolean } = {},
): Uint8Array {
  const flags = (options.inline ? 0x8000 : 0) | (options.compressed ? 0x4000 : 0)
  return emfPlusRecord(0x400a, flags, [
    ...u32(brushId),
    ...u32(rects.length),
    ...rects.flatMap((rect) => rectData(rect, options.compressed ?? false)),
  ])
}

export function emfPlusDrawRects(
  penId: number,
  rects: EmfBounds[],
  options: { compressed?: boolean } = {},
): Uint8Array {
  const flags = (options.compressed ? 0x4000 : 0) | (penId & 0xff)
  return emfPlusRecord(0x400b, flags, [
    ...u32(rects.length),
    ...rects.flatMap((rect) => rectData(rect, options.compressed ?? false)),
  ])
}

export function emfPlusFillEllipse(
  brushId: number,
  rect: EmfBounds,
  options: { inline?: boolean; compressed?: boolean } = {},
): Uint8Array {
  const flags = (options.inline ? 0x8000 : 0) | (options.compressed ? 0x4000 : 0)
  return emfPlusRecord(0x400e, flags, [...u32(brushId), ...rectData(rect, options.compressed ?? false)])
}

export function emfPlusDrawEllipse(
  penId: number,
  rect: EmfBounds,
  options: { compressed?: boolean } = {},
): Uint8Array {
  const flags = (options.compressed ? 0x4000 : 0) | (penId & 0xff)
  return emfPlusRecord(0x400f, flags, rectData(rect, options.compressed ?? false))
}

export function emfPlusDrawString(
  fontId: number,
  color: number,
  rect: EmfBounds,
  text: string,
): Uint8Array {
  const chars = [...text].flatMap((character) => u16(character.charCodeAt(0)))
  return emfPlusRecord(0x401c, 0x8000 | (fontId & 0xff), [
    ...u32(color),
    ...u32(0),
    ...u32([...text].length),
    ...rectData(rect, false),
    ...chars,
  ])
}

export function emfPlusPathObject(
  id: number,
  points: EmfPoint[],
  types: number[],
  options: { compressed?: boolean } = {},
): Uint8Array {
  const flags = options.compressed ? 0x4000 : 0
  return emfPlusRecord(0x4008, (3 << 8) | (id & 0xff), [
    ...u32(0xdbc01002),
    ...u32(points.length),
    ...u32(flags),
    ...pointBytes(points, options.compressed ?? false),
    ...types,
  ])
}

export function emfPlusFillPath(id: number, brushId: number, inline = false): Uint8Array {
  return emfPlusRecord(0x4014, (inline ? 0x8000 : 0) | (id & 0xff), u32(brushId))
}

export function emfPlusDrawPath(id: number, penId: number): Uint8Array {
  return emfPlusRecord(0x4015, id & 0xff, u32(penId))
}

export function emfPlusPngImageObject(id: number, png: Uint8Array): Uint8Array {
  return emfPlusRecord(0x4008, (5 << 8) | (id & 0xff), [
    ...u32(0xdbc01002),
    ...u32(1),
    ...u32(1),
    ...u32(1),
    ...u32(png.length),
    ...u32(0x0026200a),
    ...u32(1),
    ...png,
  ])
}

export function emfPlusDrawImage(id: number, rect: EmfBounds, compressed = false): Uint8Array {
  return emfPlusRecord(0x401a, (compressed ? 0x4000 : 0) | (id & 0xff), [
    ...u32(0xffffffff),
    ...u32(2),
    ...floatBytes(0),
    ...floatBytes(0),
    ...floatBytes(1),
    ...floatBytes(1),
    ...rectData(rect, compressed),
  ])
}

export function emfPlusSetWorldTransform(
  m11: number,
  m12: number,
  m21: number,
  m22: number,
  dx: number,
  dy: number,
): Uint8Array {
  return emfPlusRecord(0x402a, 0, [
    ...floatBytes(m11),
    ...floatBytes(m12),
    ...floatBytes(m21),
    ...floatBytes(m22),
    ...floatBytes(dx),
    ...floatBytes(dy),
  ])
}

export function emfPlusSave(index: number): Uint8Array {
  return emfPlusRecord(0x4025, 0, u32(index))
}

export function emfPlusRestore(index: number): Uint8Array {
  return emfPlusRecord(0x4026, 0, u32(index))
}

export function emfPlusSetClipRect(rect: EmfBounds): Uint8Array {
  return emfPlusRecord(0x4032, 0, rectData(rect, false))
}

export function emfPlusResetClip(): Uint8Array {
  return emfPlusRecord(0x4031, 0)
}

export function dib24(width: number, height: number, rgb: [number, number, number][]): {
  header: Uint8Array
  bits: Uint8Array
} {
  const header = new Uint8Array(40)
  const view = new DataView(header.buffer)
  const rowBytes = ((width * 3 + 3) >> 2) << 2
  view.setUint32(0, 40, true)
  view.setInt32(4, width, true)
  view.setInt32(8, height, true)
  view.setUint16(12, 1, true)
  view.setUint16(14, 24, true)
  view.setUint32(16, 0, true)
  view.setUint32(20, rowBytes * height, true)
  const bits = new Uint8Array(rowBytes * height)
  for (let row = 0; row < height; row += 1) {
    const sourceRow = height - 1 - row
    for (let column = 0; column < width; column += 1) {
      const color = rgb[sourceRow * width + column] ?? [0, 0, 0]
      const at = row * rowBytes + column * 3
      bits[at] = color[2]
      bits[at + 1] = color[1]
      bits[at + 2] = color[0]
    }
  }
  return { header, bits }
}

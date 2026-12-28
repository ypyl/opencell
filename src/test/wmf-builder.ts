import { concat, u16, u32 } from './biff-builder'

/** Minimal placeable Windows Metafile records for decoder and picture tests. */

export type WmfBounds = { left: number; top: number; right: number; bottom: number }

export function wmfRecord(fn: number, payload: number[] = []): Uint8Array {
  const padded = payload.length % 2 === 0 ? payload : [...payload, 0]
  return Uint8Array.from([...u32((6 + padded.length) / 2), ...u16(fn), ...padded])
}

export function wmfColor(red: number, green: number, blue: number): number {
  return (red & 0xff) | ((green & 0xff) << 8) | ((blue & 0xff) << 16)
}

export function buildWmf(bounds: WmfBounds, records: Uint8Array[]): Uint8Array {
  const eof = wmfRecord(0)
  const all = [...records, eof]
  const body = all.reduce((sum, record) => sum + record.length, 0)
  const header = new Uint8Array(18)
  const view = new DataView(header.buffer)
  view.setUint16(0, 1, true)
  view.setUint16(2, 9, true)
  view.setUint16(4, 0x0300, true)
  view.setUint32(6, (18 + body) / 2, true)
  view.setUint16(10, 16, true)
  view.setUint32(12, 0, true)
  view.setUint16(16, 0, true)
  const placeable = new Uint8Array(22)
  const placeView = new DataView(placeable.buffer)
  placeView.setUint32(0, 0x9ac6cdd7, true)
  placeView.setUint16(4, 0, true)
  placeView.setInt16(6, bounds.left, true)
  placeView.setInt16(8, bounds.top, true)
  placeView.setInt16(10, bounds.right, true)
  placeView.setInt16(12, bounds.bottom, true)
  placeView.setUint16(14, 1000, true)
  placeView.setUint32(16, 0, true)
  placeView.setUint16(20, 0, true)
  return concat([placeable, header, ...all])
}

export function createBrushIndirect(color: number, style = 0): Uint8Array {
  return wmfRecord(0x02fc, [...u16(style), ...u32(color), ...u16(0)])
}

export function createPenIndirect(color: number, style = 0, width = 1): Uint8Array {
  return wmfRecord(0x02fa, [...u16(style), ...u16(width), ...u16(0), ...u32(color)])
}

export function createFont(options: {
  height?: number
  weight?: number
  italic?: boolean
  underline?: boolean
  strike?: boolean
  face?: string
} = {}): Uint8Array {
  const data = new Uint8Array(50)
  const view = new DataView(data.buffer)
  view.setInt16(0, options.height ?? -12, true)
  view.setInt16(8, options.weight ?? 400, true)
  data[10] = options.italic ? 1 : 0
  data[11] = options.underline ? 1 : 0
  data[12] = options.strike ? 1 : 0
  const face = options.face ?? 'Arial'
  for (let index = 0; index < Math.min(31, face.length); index += 1) {
    data[18 + index] = face.charCodeAt(index) & 0xff
  }
  return wmfRecord(0x02fb, [...data])
}

export function selectObject(index: number): Uint8Array {
  return wmfRecord(0x012d, u16(index))
}

export function deleteObject(index: number): Uint8Array {
  return wmfRecord(0x01f0, u16(index))
}

export function polygon(points: { x: number; y: number }[]): Uint8Array {
  return wmfRecord(0x0324, [
    ...u16(points.length),
    ...points.flatMap((point) => [...u16(point.x & 0xffff), ...u16(point.y & 0xffff)]),
  ])
}

export function polyline(points: { x: number; y: number }[]): Uint8Array {
  return wmfRecord(0x0325, [
    ...u16(points.length),
    ...points.flatMap((point) => [...u16(point.x & 0xffff), ...u16(point.y & 0xffff)]),
  ])
}

export function rectangle(left: number, top: number, right: number, bottom: number): Uint8Array {
  return wmfRecord(0x041b, [...u16(bottom), ...u16(right), ...u16(top), ...u16(left)])
}

export function ellipse(left: number, top: number, right: number, bottom: number): Uint8Array {
  return wmfRecord(0x0418, [...u16(bottom), ...u16(right), ...u16(top), ...u16(left)])
}

export function roundRect(
  left: number,
  top: number,
  right: number,
  bottom: number,
  width: number,
  height: number,
): Uint8Array {
  return wmfRecord(0x061c, [
    ...u16(height),
    ...u16(width),
    ...u16(bottom),
    ...u16(right),
    ...u16(top),
    ...u16(left),
  ])
}

export function setWindowOrg(x: number, y: number): Uint8Array {
  return wmfRecord(0x020b, [...u16(y), ...u16(x)])
}

export function setWindowExt(x: number, y: number): Uint8Array {
  return wmfRecord(0x020c, [...u16(y), ...u16(x)])
}

export function setTextColor(color: number): Uint8Array {
  return wmfRecord(0x0209, u32(color))
}

export function textOut(x: number, y: number, text: string): Uint8Array {
  const bytes = [...text].map((character) => character.charCodeAt(0) & 0xff)
  const padded = bytes.length % 2 === 0 ? bytes : [...bytes, 0]
  return wmfRecord(0x0521, [...u16(bytes.length), ...padded, ...u16(y), ...u16(x)])
}

export function stretchDib(
  destination: WmfBounds,
  header: Uint8Array,
  bits: Uint8Array,
): Uint8Array {
  const width = destination.right - destination.left
  const height = destination.bottom - destination.top
  return wmfRecord(0x0b41, [
    ...u32(0x00cc0020),
    ...u16(height),
    ...u16(width),
    ...u16(0),
    ...u16(0),
    ...u16(height),
    ...u16(width),
    ...u16(destination.top),
    ...u16(destination.left),
    ...header,
    ...bits,
  ])
}

export function intersectClipRect(left: number, top: number, right: number, bottom: number): Uint8Array {
  return wmfRecord(0x0416, [...u16(bottom), ...u16(right), ...u16(top), ...u16(left)])
}

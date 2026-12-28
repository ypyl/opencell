/** A BIFF8 record stream in memory, for tests. */
export function record(id: number, payload: Uint8Array | number[] | string): Uint8Array {
  const data =
    typeof payload === 'string'
      ? Uint8Array.from(payload, (character) => character.charCodeAt(0) & 0xff)
      : payload instanceof Uint8Array
        ? payload
        : Uint8Array.from(payload)

  const out = new Uint8Array(4 + data.length)
  out[0] = id & 0xff
  out[1] = (id >> 8) & 0xff
  out[2] = data.length & 0xff
  out[3] = (data.length >> 8) & 0xff
  out.set(data, 4)
  return out
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

export const BOF = 0x0809
export const EOF = 0x000a
export const BOUNDSHEET = 0x0085
export const SST = 0x00fc
export const CONTINUE = 0x003c
export const LABELSST = 0x00fd
export const NUMBER = 0x0203
export const RK = 0x027e
export const FORMULA = 0x0006
export const STRING = 0x0207
export const BOOLERR = 0x0205
export const FILEPASS = 0x002f
export const MERGEDCELLS = 0x00e5
export const MULRK = 0x00bd

export function u16(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff]
}

export function u32(value: number): number[] {
  return [...u16(value & 0xffff), ...u16((value >>> 16) & 0xffff)]
}

export function double(value: number): number[] {
  const buffer = new ArrayBuffer(8)
  new DataView(buffer).setFloat64(0, value, true)
  return [...new Uint8Array(buffer)]
}

/** One eight-bit string as a length, a flags byte, and the characters. */
export function text(value: string): number[] {
  return [...u16(value.length), 0, ...Uint8Array.from(value, (c) => c.charCodeAt(0) & 0xff)]
}

export function boundsheet(name: string, offset: number, hidden = 0): Uint8Array {
  const chars = Uint8Array.from(name, (c) => c.charCodeAt(0) & 0xff)
  return record(BOUNDSHEET, [
    ...u32(offset),
    hidden,
    0,
    chars.length,
    0,
    ...chars,
  ])
}

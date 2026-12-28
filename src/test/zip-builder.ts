/**
 * Builds a zip in memory for tests. Entries are stored, not deflated, so no
 * compressor is needed and the same helper works in every environment.
 */
type Entry = { name: string; data: string | Uint8Array }

const encoder = new TextEncoder()

function writeU64(view: DataView, at: number, value: number): void {
  view.setUint32(at, value % 0x1_0000_0000, true)
  view.setUint32(at + 4, Math.floor(value / 0x1_0000_0000), true)
}

export function buildZip(entries: Entry[], options: { zip64?: boolean } = {}): Uint8Array {
  const zip64 = options.zip64 ?? false
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const name = encoder.encode(entry.name)
    const data = typeof entry.data === 'string' ? encoder.encode(entry.data) : entry.data
    const crc = crc32(data)
    const localExtraLength = zip64 ? 20 : 0
    const localExtra = new Uint8Array(localExtraLength)
    if (zip64) {
      const ev = new DataView(localExtra.buffer)
      ev.setUint16(0, 0x0001, true)
      ev.setUint16(2, 16, true)
      writeU64(ev, 4, data.length)
      writeU64(ev, 12, data.length)
    }

    const local = new Uint8Array(30 + name.length + localExtraLength + data.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(4, zip64 ? 45 : 20, true)
    lv.setUint16(6, 0, true)
    lv.setUint16(8, 0, true)
    lv.setUint16(10, 0, true)
    lv.setUint16(12, 0, true)
    lv.setUint32(14, crc, true)
    lv.setUint32(18, zip64 ? 0xffffffff : data.length, true)
    lv.setUint32(22, zip64 ? 0xffffffff : data.length, true)
    lv.setUint16(26, name.length, true)
    lv.setUint16(28, localExtraLength, true)
    local.set(name, 30)
    local.set(localExtra, 30 + name.length)
    local.set(data, 30 + name.length + localExtraLength)
    locals.push(local)

    const centralExtraLength = zip64 ? 28 : 0
    const centralExtra = new Uint8Array(centralExtraLength)
    if (zip64) {
      const ev = new DataView(centralExtra.buffer)
      ev.setUint16(0, 0x0001, true)
      ev.setUint16(2, 24, true)
      writeU64(ev, 4, data.length)
      writeU64(ev, 12, data.length)
      writeU64(ev, 20, offset)
    }

    const central = new Uint8Array(46 + name.length + centralExtraLength)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(4, zip64 ? 45 : 20, true)
    cv.setUint16(6, zip64 ? 45 : 20, true)
    cv.setUint16(8, 0, true)
    cv.setUint16(10, 0, true)
    cv.setUint16(12, 0, true)
    cv.setUint16(14, 0, true)
    cv.setUint32(16, crc, true)
    cv.setUint32(20, zip64 ? 0xffffffff : data.length, true)
    cv.setUint32(24, zip64 ? 0xffffffff : data.length, true)
    cv.setUint16(28, name.length, true)
    cv.setUint16(30, centralExtraLength, true)
    cv.setUint32(42, zip64 ? 0xffffffff : offset, true)
    central.set(name, 46)
    central.set(centralExtra, 46 + name.length)
    centrals.push(central)

    offset += local.length
  }

  const directorySize = centrals.reduce((sum, part) => sum + part.length, 0)
  const zip64Record = new Uint8Array(zip64 ? 56 : 0)
  const locator = new Uint8Array(zip64 ? 20 : 0)
  if (zip64) {
    const zv = new DataView(zip64Record.buffer)
    zv.setUint32(0, 0x06064b50, true)
    writeU64(zv, 4, 44)
    zv.setUint16(12, 45, true)
    zv.setUint16(14, 45, true)
    writeU64(zv, 24, entries.length)
    writeU64(zv, 32, entries.length)
    writeU64(zv, 40, directorySize)
    writeU64(zv, 48, offset)
    const lv = new DataView(locator.buffer)
    lv.setUint32(0, 0x07064b50, true)
    writeU64(lv, 8, offset + directorySize)
  }
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  if (zip64) {
    ev.setUint16(8, 0xffff, true)
    ev.setUint16(10, 0xffff, true)
    ev.setUint32(12, 0xffffffff, true)
    ev.setUint32(16, 0xffffffff, true)
  } else {
    ev.setUint16(8, entries.length, true)
    ev.setUint16(10, entries.length, true)
    ev.setUint32(12, directorySize, true)
    ev.setUint32(16, offset, true)
  }

  const parts = [...locals, ...centrals, ...(zip64 ? [zip64Record, locator] : []), end]
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

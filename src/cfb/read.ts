import { LIMITS, WorkbookError, notAWorkbook, overLimit } from '../limits'

/**
 * The OLE2 compound file, which is the container a legacy `.xls` lives in: a
 * small filesystem with a FAT, a directory, and a mini-stream for small files.
 */
export type CompoundFile = {
  names(): string[]
  read(name: string): Uint8Array | null
}

const END_OF_CHAIN = 0xfffffffe
const FREE = 0xffffffff

const SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]

type Entry = {
  name: string
  type: number
  start: number
  size: number
}

export function isCompoundFile(bytes: Uint8Array): boolean {
  return SIGNATURE.every((byte, index) => bytes[index] === byte)
}

export function readCompoundFile(bytes: Uint8Array): CompoundFile {
  if (!isCompoundFile(bytes)) notAWorkbook('it is not a compound file')
  if (bytes.length < 512) notAWorkbook('it is shorter than a compound file header')
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const u16 = (at: number) => view.getUint16(at, true)
  const u32 = (at: number) => view.getUint32(at, true)

  const sectorShift = u16(30)
  const miniSectorShift = u16(32)
  if (sectorShift < 7 || sectorShift > 16) notAWorkbook('its sector size is impossible')
  if (miniSectorShift > sectorShift) notAWorkbook('its sector size is impossible')
  const sectorSize = 1 << sectorShift
  const miniSectorSize = 1 << miniSectorShift
  const fatCount = u32(44)
  const directoryStart = u32(48)
  const cutoff = u32(56)
  const miniFatStart = u32(60)
  const miniFatCount = u32(64)
  let difatStart = u32(68)
  let difatCount = u32(72)

  // Sectors are numbered from zero after the 512-byte header, and a final
  // sector may be shorter than the full sector size.
  const maxSectors = Math.floor((bytes.length - 1) / sectorSize)
  if (fatCount > maxSectors) notAWorkbook('its allocation table is larger than the file')

  const sectorAt = (sector: number) => (sector + 1) * sectorSize

  const payload = (sector: number): Uint8Array => {
    const start = sectorAt(sector)
    if (start >= bytes.length) notAWorkbook('a sector points past the end of the file')
    return bytes.subarray(start, Math.min(bytes.length, start + sectorSize))
  }

  const checkedSize = (size: number): number => {
    if (!Number.isSafeInteger(size) || size < 0) notAWorkbook('a stream size is impossible')
    if (size > LIMITS.uncompressedBytes) {
      overLimit('uncompressed size', LIMITS.uncompressedBytes)
    }
    return size
  }

  // The DIFAT lists which sectors hold the FAT. The first 109 entries sit in the
  // header, and the rest are chained through sectors of their own. Each sector
  // may appear once: repeating one lets a small file amplify its table.
  const fatSectors: number[] = []
  const seenFat = new Set<number>()
  const addFatSector = (sector: number): void => {
    if (sector === FREE || fatSectors.length >= fatCount) return
    if (sector >= maxSectors) notAWorkbook('its allocation table points past the end of the file')
    if (seenFat.has(sector)) notAWorkbook('its allocation table repeats a sector')
    seenFat.add(sector)
    fatSectors.push(sector)
  }
  for (let index = 0; index < 109; index += 1) addFatSector(u32(76 + index * 4))

  const seenDifat = new Set<number>()
  let guard = 0
  while (
    difatStart !== END_OF_CHAIN &&
    difatStart !== FREE &&
    difatCount > 0 &&
    fatSectors.length < fatCount
  ) {
    if ((guard += 1) > 4096) notAWorkbook('its allocation table loops')
    if (difatStart >= maxSectors) notAWorkbook('a sector points past the end of the file')
    if (seenDifat.has(difatStart)) notAWorkbook('its allocation table loops')
    seenDifat.add(difatStart)
    const sector = payload(difatStart)
    const entries = Math.floor(sector.length / 4)
    if (entries < 1) notAWorkbook('its allocation table is malformed')
    const sectorView = new DataView(sector.buffer, sector.byteOffset, sector.byteLength)
    for (let index = 0; index < entries - 1; index += 1) {
      addFatSector(sectorView.getUint32(index * 4, true))
    }
    difatStart = sectorView.getUint32((entries - 1) * 4, true)
    difatCount -= 1
  }

  const fat: number[] = []
  for (const sector of fatSectors.slice(0, fatCount)) {
    const data = payload(sector)
    const dataView = new DataView(data.buffer, data.byteOffset, data.byteLength)
    for (let index = 0; index < Math.floor(data.length / 4); index += 1) {
      fat.push(dataView.getUint32(index * 4, true))
    }
  }
  if (fat.length === 0) notAWorkbook('the file has no allocation table')

  const chain = (start: number, table: number[], limit: number): number[] => {
    const sectors: number[] = []
    const seen = new Set<number>()
    let sector = start

    while (sector !== END_OF_CHAIN && sector !== FREE) {
      if (seen.has(sector)) notAWorkbook('a sector chain loops')
      if (sector >= limit) notAWorkbook('a sector chain points past its own table')
      seen.add(sector)
      sectors.push(sector)
      sector = table[sector]
      if (sectors.length > 1_000_000) notAWorkbook('a sector chain is too long')
    }
    return sectors
  }

  const gather = (sectors: number[], size: number): Uint8Array => {
    const out = new Uint8Array(checkedSize(size))
    let at = 0
    for (const sector of sectors) {
      const data = payload(sector)
      const take = Math.min(data.length, out.length - at)
      out.set(data.subarray(0, take), at)
      at += take
      if (at >= out.length) break
    }
    return out
  }

  const directorySectors = chain(directoryStart, fat, fat.length)
  const directoryBytes = gather(directorySectors, directorySectors.length * sectorSize)

  const entries: Entry[] = []
  const directoryView = new DataView(
    directoryBytes.buffer,
    directoryBytes.byteOffset,
    directoryBytes.byteLength,
  )

  for (let at = 0; at + 128 <= directoryBytes.length; at += 128) {
    const nameLength = directoryView.getUint16(at + 64, true)
    const type = directoryBytes[at + 66]
    if (type === 0 || nameLength === 0) continue

    const name = decodeName(directoryBytes.subarray(at, at + Math.max(0, nameLength - 2)))
    entries.push({
      name,
      type,
      start: directoryView.getUint32(at + 116, true),
      size: directoryView.getUint32(at + 120, true),
    })
  }

  const root = entries.find((entry) => entry.type === 5)
  const miniFat = miniFatCount > 0 && miniFatStart !== FREE ? chain(miniFatStart, fat, fat.length) : []
  const miniFatTable: number[] = []
  for (const sector of miniFat) {
    const data = payload(sector)
    const dataView = new DataView(data.buffer, data.byteOffset, data.byteLength)
    for (let index = 0; index < Math.floor(data.length / 4); index += 1) {
      miniFatTable.push(dataView.getUint32(index * 4, true))
    }
  }

  const miniStream = root && root.size > 0 ? gather(chain(root.start, fat, fat.length), root.size) : new Uint8Array(0)

  const read = (name: string): Uint8Array | null => {
    const wanted = name.toLowerCase()
    const entry = entries.find(
      (candidate) => candidate.type === 2 && candidate.name.toLowerCase() === wanted,
    )
    if (!entry) return null

    if (entry.size < cutoff) {
      const out = new Uint8Array(checkedSize(entry.size))
      const sectors = chain(entry.start, miniFatTable, miniFatTable.length)
      let at = 0
      for (const sector of sectors) {
        const start = sector * miniSectorSize
        if (start >= miniStream.length) break
        const take = Math.min(miniSectorSize, out.length - at, miniStream.length - start)
        out.set(miniStream.subarray(start, start + take), at)
        at += take
        if (at >= out.length) break
      }
      return out
    }

    return gather(chain(entry.start, fat, fat.length), entry.size)
  }

  return {
    names: () => entries.filter((entry) => entry.type === 2).map((entry) => entry.name),
    read,
  }
}

function decodeName(bytes: Uint8Array): string {
  let out = ''
  for (let at = 0; at + 1 < bytes.length; at += 2) {
    out += String.fromCharCode(bytes[at] | (bytes[at + 1] << 8))
  }
  return out
}

export function encryptedContainer(): never {
  throw new WorkbookError(
    'This workbook is encrypted. A password-protected file cannot be read, and this one is not damaged.',
  )
}

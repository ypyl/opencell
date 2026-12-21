/**
 * A compound file in memory, for tests. The mini-stream cutoff is written as
 * zero so every stream is read through the main allocation table: a real file
 * uses both paths, and the corpus covers that.
 */
type Stream = { name: string; data: Uint8Array }

const SECTOR = 512
const END = 0xfffffffe
const FAT_MARKER = 0xfffffffd

export function buildCompoundFile(streams: Stream[]): Uint8Array {
  const sectorOf = (count: number) => Math.ceil(count / SECTOR)

  const directorySectors = Math.max(1, sectorOf((streams.length + 1) * 128))
  const dataSectors = streams.map((stream) => Math.max(1, sectorOf(stream.data.length)))
  const dataSectorCount = dataSectors.reduce((sum, count) => sum + count, 0)

  let fatSectorCount = 1
  for (;;) {
    const needed = Math.ceil(
      (fatSectorCount + directorySectors + dataSectorCount) / (SECTOR / 4),
    )
    if (needed <= fatSectorCount) break
    fatSectorCount = needed
  }
  const totalSectors = fatSectorCount + directorySectors + dataSectorCount
  const firstDataSector = fatSectorCount + directorySectors
  if (fatSectorCount > 109) throw new Error('test compound file needs DIFAT sectors')

  const bytes = new Uint8Array(SECTOR * (totalSectors + 1))
  const view = new DataView(bytes.buffer)

  // Header
  bytes.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], 0)
  view.setUint16(24, 0x003e, true)
  view.setUint16(26, 0x0003, true)
  view.setUint16(28, 0xfffe, true)
  view.setUint16(30, 9, true) // 512 byte sectors
  view.setUint16(32, 6, true) // 64 byte mini sectors
  view.setUint32(40, 0, true)
  view.setUint32(44, fatSectorCount, true)
  view.setUint32(48, fatSectorCount, true) // directory starts after the FAT sectors
  view.setUint32(52, 0, true)
  view.setUint32(56, 0, true) // nothing is small enough for the mini-stream
  view.setUint32(60, END, true)
  view.setUint32(64, 0, true)
  view.setUint32(68, END, true)
  view.setUint32(72, 0, true)
  for (let index = 0; index < 109; index += 1) view.setUint32(76 + index * 4, 0xffffffff, true)
  for (let index = 0; index < fatSectorCount; index += 1) view.setUint32(76 + index * 4, index, true)

  const fatOffset = SECTOR
  const fatView = new DataView(bytes.buffer, fatOffset, fatSectorCount * SECTOR)
  for (let index = 0; index < fatSectorCount * (SECTOR / 4); index += 1) {
    fatView.setUint32(index * 4, 0xffffffff, true)
  }
  for (let index = 0; index < fatSectorCount; index += 1) {
    fatView.setUint32(index * 4, FAT_MARKER, true)
  }

  for (let index = 0; index < directorySectors; index += 1) {
    const sector = fatSectorCount + index
    fatView.setUint32(sector * 4, index + 1 < directorySectors ? sector + 1 : END, true)
  }

  let cursor = firstDataSector
  const starts: number[] = []
  for (const count of dataSectors) {
    starts.push(cursor)
    for (let index = 0; index < count; index += 1) {
      fatView.setUint32((cursor + index) * 4, index + 1 < count ? cursor + index + 1 : END, true)
    }
    cursor += count
  }

  // Directory: the root entry, then one stream entry each.
  const directoryOffset = SECTOR * (fatSectorCount + 1)

  const directoryView = new DataView(bytes.buffer, directoryOffset)

  const writeEntry = (
    index: number,
    name: string,
    type: number,
    start: number,
    size: number,
  ) => {
    const at = index * 128
    for (let character = 0; character < name.length; character += 1) {
      directoryView.setUint16(at + character * 2, name.charCodeAt(character), true)
    }
    directoryView.setUint16(at + 64, (name.length + 1) * 2, true)
    bytes[directoryOffset + at + 66] = type
    directoryView.setUint32(at + 116, start, true)
    directoryView.setUint32(at + 120, size, true)
  }

  writeEntry(0, 'Root Entry', 5, END, 0)
  streams.forEach((stream, index) => {
    writeEntry(index + 1, stream.name, 2, starts[index], stream.data.length)
    bytes.set(stream.data, SECTOR * (starts[index] + 1))
  })

  return bytes
}

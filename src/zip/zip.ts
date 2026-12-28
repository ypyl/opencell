import { LIMITS, WorkbookError, notAWorkbook, overLimit } from '../limits'

export type ZipEntry = {
  name: string
  method: number
  compressedSize: number
  size: number
  offset: number
}

export type Zip = {
  entries: Map<string, ZipEntry>
  read(name: string): Promise<Uint8Array>
}

const EOCD = 0x06054b50
const ZIP64_EOCD = 0x06064b50
const ZIP64_LOCATOR = 0x07064b50
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50
const ZIP64_EXTRA = 0x0001
const SENTINEL32 = 0xffffffff
const SENTINEL16 = 0xffff

const EOCD_MIN = 22
const COMMENT_MAX = 65_535

/**
 * A zip reader for one workbook. Reads the central directory up front, then a
 * single entry on demand. No encryption and no multi-disk support: a workbook
 * that needs those is refused by `readZip` or by its caller.
 */
export function readZip(bytes: Uint8Array): Zip {
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const eocd = findEndOfCentralDirectory(view)
  let count = view.getUint16(eocd + 10, true)
  let directorySize = view.getUint32(eocd + 12, true)
  let directoryOffset = view.getUint32(eocd + 16, true)

  const locatorAt = eocd - 20
  if (locatorAt >= 0 && view.getUint32(locatorAt, true) === ZIP64_LOCATOR) {
    const zip64Offset = uint64(view, locatorAt + 8)
    if (zip64Offset === null || zip64Offset + 56 > view.byteLength) {
      notAWorkbook('its zip64 directory locator points past the end of the file')
    }
    if (view.getUint32(zip64Offset, true) !== ZIP64_EOCD) {
      notAWorkbook('its zip64 directory has no record')
    }
    const recordSize = uint64(view, zip64Offset + 4)
    if (recordSize === null || recordSize < 44 || zip64Offset + 12 + recordSize > view.byteLength) {
      notAWorkbook('its zip64 directory is malformed')
    }
    const disk = view.getUint32(zip64Offset + 16, true)
    const directoryDisk = view.getUint32(zip64Offset + 20, true)
    if (disk !== 0 || directoryDisk !== 0) {
      notAWorkbook('its zip64 directory is on another disk')
    }
    const entriesOnDisk = uint64(view, zip64Offset + 24)
    const totalEntries = uint64(view, zip64Offset + 32)
    const directorySize64 = uint64(view, zip64Offset + 40)
    const directoryOffset64 = uint64(view, zip64Offset + 48)
    if (
      entriesOnDisk === null ||
      totalEntries === null ||
      directorySize64 === null ||
      directoryOffset64 === null ||
      entriesOnDisk !== totalEntries
    ) {
      notAWorkbook('its zip64 directory is malformed')
    }
    count = totalEntries
    directorySize = directorySize64
    directoryOffset = directoryOffset64
  }

  if (count > LIMITS.entries) overLimit('file entry', LIMITS.entries)
  if (directoryOffset + directorySize > view.byteLength) {
    notAWorkbook('its directory points past the end of the file')
  }

  const entries = new Map<string, ZipEntry>()
  let uncompressed = 0
  let readBytes = 0
  let at = directoryOffset

  for (let i = 0; i < count; i += 1) {
    if (at + 46 > view.byteLength || view.getUint32(at, true) !== CENTRAL) {
      notAWorkbook('its directory is malformed')
    }

    const nameLength = view.getUint16(at + 28, true)
    const extraLength = view.getUint16(at + 30, true)
    const commentLength = view.getUint16(at + 32, true)
    const name = decode(bytes.subarray(at + 46, at + 46 + nameLength))
    const compressed32 = view.getUint32(at + 20, true)
    const size32 = view.getUint32(at + 24, true)
    const offset32 = view.getUint32(at + 42, true)
    const diskStart = view.getUint16(at + 34, true)
    const needsSize = size32 === SENTINEL32
    const needsCompressed = compressed32 === SENTINEL32
    const needsOffset = offset32 === SENTINEL32
    const needsDisk = diskStart === SENTINEL16
    let compressedSize = compressed32
    let size = size32
    let offset = offset32
    if (needsSize || needsCompressed || needsOffset || needsDisk) {
      const extraAt = at + 46 + nameLength
      if (extraAt + extraLength > view.byteLength) notAWorkbook('its directory entry extra field is malformed')
      const extra = new DataView(bytes.buffer, bytes.byteOffset + extraAt, extraLength)
      const values = readZip64Extra(extra, needsSize, needsCompressed, needsOffset, needsDisk)
      if (!values) notAWorkbook('its zip64 entry is malformed')
      if (needsSize) size = values.size!
      if (needsCompressed) compressedSize = values.compressedSize!
      if (needsOffset) offset = values.offset!
    }
    if (!Number.isSafeInteger(offset) || offset < 0) notAWorkbook('its entry offset is malformed')

    entries.set(name, {
      name,
      method: view.getUint16(at + 10, true),
      compressedSize,
      size,
      offset,
    })
    uncompressed += size
    if (!Number.isFinite(uncompressed) || uncompressed > LIMITS.uncompressedBytes) {
      overLimit('uncompressed size', LIMITS.uncompressedBytes)
    }
    at += 46 + nameLength + extraLength + commentLength
  }

  if (uncompressed > LIMITS.uncompressedBytes) {
    overLimit('uncompressed size', LIMITS.uncompressedBytes)
  }

  return {
    entries,
    async read(name: string): Promise<Uint8Array> {
      const entry = entries.get(name)
      if (!entry) throw new WorkbookError(`The workbook has no part named ${name}.`)

      const remaining = LIMITS.uncompressedBytes - readBytes
      if (remaining < 0) overLimit('uncompressed size', LIMITS.uncompressedBytes)
      const data = await readEntry(bytes, view, entry, remaining)
      readBytes += data.length
      if (readBytes > LIMITS.uncompressedBytes) {
        overLimit('uncompressed size', LIMITS.uncompressedBytes)
      }
      return data
    },
  }
}

async function readEntry(
  bytes: Uint8Array,
  view: DataView,
  entry: ZipEntry,
  remaining: number,
): Promise<Uint8Array> {
  const at = entry.offset
  if (at + 30 > view.byteLength || view.getUint32(at, true) !== LOCAL) {
    notAWorkbook(`its part ${entry.name} has no local header`)
  }

  const nameLength = view.getUint16(at + 26, true)
  const extraLength = view.getUint16(at + 28, true)
  const start = at + 30 + nameLength + extraLength
  const end = start + entry.compressedSize

  if (end > bytes.byteLength) notAWorkbook(`its part ${entry.name} runs past the end of the file`)
  if (entry.size > LIMITS.uncompressedBytes) {
    overLimit('uncompressed size', LIMITS.uncompressedBytes)
  }

  const raw = bytes.subarray(start, end)
  if (entry.method === 0) {
    if (raw.length > remaining) overLimit('uncompressed size', LIMITS.uncompressedBytes)
    return raw
  }
  if (entry.method !== 8) {
    notAWorkbook(`its part ${entry.name} uses compression method ${entry.method}`)
  }

  return inflateRaw(
    raw,
    Math.min(LIMITS.uncompressedBytes, remaining),
    LIMITS.uncompressedBytes,
  )
}

/**
 * Inflate one entry, stopping as soon as the output passes the limit. The size
 * the entry declares is not trusted: a bomb declares a small one.
 */
export async function inflateRaw(
  raw: Uint8Array,
  limit: number,
  reportedLimit = limit,
): Promise<Uint8Array> {
  let fed = 0
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
  let inputYield = now()
  const input = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (fed >= raw.length) {
        controller.close()
        return
      }
      const end = Math.min(raw.length, fed + 64 * 1024)
      controller.enqueue(raw.subarray(fed, end))
      fed = end
      if (now() - inputYield >= 24) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0))
        inputYield = now()
      }
    },
  })

  const decompressor = new DecompressionStream('deflate-raw') as unknown as TransformStream<
    Uint8Array,
    Uint8Array
  >
  const reader = input.pipeThrough(decompressor).getReader()
  const parts: Uint8Array[] = []
  let total = 0
  let lastYield = now()

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break

    total += value.length
    if (total > limit) {
      await reader.cancel()
      overLimit('uncompressed size', reportedLimit)
    }
    parts.push(value)
    if (now() - lastYield >= 24) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      lastYield = now()
    }
  }

  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

function findEndOfCentralDirectory(view: DataView): number {
  const last = view.byteLength - EOCD_MIN
  const first = Math.max(0, last - COMMENT_MAX)

  for (let at = last; at >= first; at -= 1) {
    if (view.getUint32(at, true) === EOCD) return at
  }

  notAWorkbook('it is not a zip archive')
}

function uint64(view: DataView, at: number): number | null {
  const low = view.getUint32(at, true)
  const high = view.getUint32(at + 4, true)
  if (high > 0x1f_ffff) return null
  return high * 0x1_0000_0000 + low
}

function readZip64Extra(
  extra: DataView,
  needsSize: boolean,
  needsCompressed: boolean,
  needsOffset: boolean,
  needsDisk: boolean,
): { size?: number; compressedSize?: number; offset?: number } | null {
  let at = 0
  while (at + 4 <= extra.byteLength) {
    const id = extra.getUint16(at, true)
    const length = extra.getUint16(at + 2, true)
    const start = at + 4
    const end = start + length
    if (end > extra.byteLength) return null
    if (id === ZIP64_EXTRA) {
      let cursor = start
      const values: { size?: number; compressedSize?: number; offset?: number } = {}
      const read = (): number | null => {
        if (cursor + 8 > end) return null
        const value = uint64(extra, cursor)
        cursor += 8
        return value
      }
      if (needsSize) {
        const value = read()
        if (value === null) return null
        values.size = value
      }
      if (needsCompressed) {
        const value = read()
        if (value === null) return null
        values.compressedSize = value
      }
      if (needsOffset) {
        const value = read()
        if (value === null) return null
        values.offset = value
      }
      if (needsDisk) {
        if (cursor + 4 > end) return null
        if (extra.getUint32(cursor, true) !== 0) return null
      }
      return values
    }
    at = end
  }
  return null
}

function decode(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

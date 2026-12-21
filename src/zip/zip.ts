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
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50

const EOCD_MIN = 22
const COMMENT_MAX = 65_535

/**
 * A zip reader for one workbook. Reads the central directory up front, then a
 * single entry on demand. No zip64, no encryption, no multi-disk: a workbook
 * that needs those is refused by `readZip` or by its caller.
 *
 * shortcut: no zip64 support, add it when a real workbook over 4 GB or with
 * more than 65,535 entries appears in the corpus.
 */
export function readZip(bytes: Uint8Array): Zip {
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const eocd = findEndOfCentralDirectory(view)
  const count = view.getUint16(eocd + 10, true)
  const directorySize = view.getUint32(eocd + 12, true)
  const directoryOffset = view.getUint32(eocd + 16, true)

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

    entries.set(name, {
      name,
      method: view.getUint16(at + 10, true),
      compressedSize: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      offset: view.getUint32(at + 42, true),
    })

    uncompressed += view.getUint32(at + 24, true)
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

function decode(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

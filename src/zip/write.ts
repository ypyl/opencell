import { crc32 } from './crc'

export type OutEntry = { name: string; data: Uint8Array }

/**
 * Writes entries back as a zip. One path for every entry rather than two: an entry
 * whose bytes changed needs a new local header anyway, and a writer with a second path
 * for the unchanged ones is a writer with a second way to be wrong.
 *
 * Sizes and offsets are recomputed from what was written. Copying them from the file
 * being replaced is how a zip ends up subtly corrupt.
 */
export async function writeZip(entries: OutEntry[]): Promise<Uint8Array> {
  const encoder = new TextEncoder()
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const name = encoder.encode(entry.name)
    const compressed = await deflate(entry.data)
    const checksum = crc32(entry.data)

    const local = new Uint8Array(30 + name.length + compressed.length)
    const view = new DataView(local.buffer)
    view.setUint32(0, 0x04034b50, true)
    view.setUint16(4, 20, true)
    view.setUint16(8, 8, true)
    view.setUint32(14, checksum, true)
    view.setUint32(18, compressed.length, true)
    view.setUint32(22, entry.data.length, true)
    view.setUint16(26, name.length, true)
    local.set(name, 30)
    local.set(compressed, 30 + name.length)
    locals.push(local)

    const central = new Uint8Array(46 + name.length)
    const centralView = new DataView(central.buffer)
    centralView.setUint32(0, 0x02014b50, true)
    centralView.setUint16(4, 20, true)
    centralView.setUint16(6, 20, true)
    centralView.setUint16(10, 8, true)
    centralView.setUint32(16, checksum, true)
    centralView.setUint32(20, compressed.length, true)
    centralView.setUint32(24, entry.data.length, true)
    centralView.setUint16(28, name.length, true)
    centralView.setUint32(42, offset, true)
    central.set(name, 46)
    centrals.push(central)

    offset += local.length
  }

  const directorySize = centrals.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22)
  const endView = new DataView(end.buffer)
  endView.setUint32(0, 0x06054b50, true)
  endView.setUint16(8, entries.length, true)
  endView.setUint16(10, entries.length, true)
  endView.setUint32(12, directorySize, true)
  endView.setUint32(16, offset, true)

  const total = offset + directorySize + end.length
  const out = new Uint8Array(total)
  let at = 0
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, at)
    at += part.length
  }
  return out
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })

  const compressor = new CompressionStream('deflate-raw') as unknown as TransformStream<
    Uint8Array,
    Uint8Array
  >
  const reader = input.pipeThrough(compressor).getReader()
  const parts: Uint8Array[] = []
  let total = 0

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    total += value.length
  }

  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

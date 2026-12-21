// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { crc32 } from '../test/zip-builder'
import { inflateRaw, readZip } from './zip'

/**
 * A zip with one deflated entry, written by hand so the reader's inflate path is
 * exercised without a fixture file. Excel writes every entry this way.
 */
async function deflatedZip(name: string, text: string): Promise<Uint8Array> {
  const encoder = new TextEncoder()
  const payload = encoder.encode(text)
  const compressed = new Uint8Array(
    await new Response(
      new Blob([payload as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw')),
    ).arrayBuffer(),
  )

  const nameBytes = encoder.encode(name)
  const local = new Uint8Array(30 + nameBytes.length + compressed.length)
  const lv = new DataView(local.buffer)
  lv.setUint32(0, 0x04034b50, true)
  lv.setUint16(4, 20, true)
  lv.setUint16(8, 8, true)
  lv.setUint32(14, crc32(payload), true)
  lv.setUint32(18, compressed.length, true)
  lv.setUint32(22, payload.length, true)
  lv.setUint16(26, nameBytes.length, true)
  local.set(nameBytes, 30)
  local.set(compressed, 30 + nameBytes.length)

  const central = new Uint8Array(46 + nameBytes.length)
  const cv = new DataView(central.buffer)
  cv.setUint32(0, 0x02014b50, true)
  cv.setUint16(4, 20, true)
  cv.setUint16(6, 20, true)
  cv.setUint16(10, 8, true)
  cv.setUint32(16, crc32(payload), true)
  cv.setUint32(20, compressed.length, true)
  cv.setUint32(24, payload.length, true)
  cv.setUint16(28, nameBytes.length, true)
  central.set(nameBytes, 46)

  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, 1, true)
  ev.setUint16(10, 1, true)
  ev.setUint32(12, central.length, true)
  ev.setUint32(16, local.length, true)

  const out = new Uint8Array(local.length + central.length + end.length)
  out.set(local, 0)
  out.set(central, local.length)
  out.set(end, local.length + central.length)
  return out
}

describe('a deflated entry', () => {
  it('is inflated back to its original bytes', async () => {
    const text = '<workbook>'.repeat(200)
    const zip = readZip(await deflatedZip('xl/workbook.xml', text))

    expect(new TextDecoder().decode(await zip.read('xl/workbook.xml'))).toBe(text)
  })

  it('stops when the output passes the limit the entry does not declare', async () => {
    const payload = new TextEncoder().encode('x'.repeat(10_000))
    const compressed = new Uint8Array(
      await new Response(
        new Blob([payload as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw')),
      ).arrayBuffer(),
    )

    await expect(inflateRaw(compressed, 100)).rejects.toThrow(/uncompressed size limit/)
  })

  it('names the workbook limit when the remaining budget is smaller', async () => {
    const payload = new TextEncoder().encode('x'.repeat(10_000))
    const compressed = new Uint8Array(
      await new Response(
        new Blob([payload as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw')),
      ).arrayBuffer(),
    )

    await expect(inflateRaw(compressed, 100, 100000)).rejects.toThrow(/limit of 100,000/)
  })
})

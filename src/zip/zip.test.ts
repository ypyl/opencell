import { describe, expect, it } from 'vitest'
import { buildZip } from '../test/zip-builder'
import { readZip } from './zip'
import { LIMITS, WorkbookError } from '../limits'

const encoder = new TextEncoder()

describe('the zip container', () => {
  it('reads an entry back exactly as it was written', async () => {
    const zip = readZip(buildZip([{ name: 'a.txt', data: 'hello workbook' }]))

    expect(new TextDecoder().decode(await zip.read('a.txt'))).toBe('hello workbook')
  })

  it('lists every entry with its size', () => {
    const zip = readZip(
      buildZip([
        { name: 'one', data: 'x' },
        { name: 'two', data: 'yy' },
      ]),
    )

    expect([...zip.entries.keys()]).toEqual(['one', 'two'])
    expect(zip.entries.get('two')?.size).toBe(2)
  })

  it('refuses a file that is not a zip archive', () => {
    expect(() => readZip(encoder.encode('name,value\n1,2\n'))).toThrow(WorkbookError)
  })

  it('refuses a directory that claims more entries than the limit', () => {
    const bytes = buildZip([{ name: 'a', data: 'x' }])
    const view = new DataView(bytes.buffer)
    view.setUint16(bytes.length - 22 + 10, 5000, true)

    expect(() => readZip(bytes)).toThrow(/entry limit/)
  })

  it('refuses an entry that runs past the end of the file', async () => {
    const bytes = buildZip([{ name: 'a', data: 'x' }])
    const zip = readZip(bytes)
    const entry = zip.entries.get('a')
    expect(entry).toBeDefined()
    if (entry) entry.compressedSize = 4096

    await expect(zip.read('a')).rejects.toThrow(WorkbookError)
  })

  it('refuses entries whose combined actual output passes the limit', async () => {
    const bytes = buildZip([
      { name: 'a', data: '123456' },
      { name: 'b', data: '123456' },
    ])
    const view = new DataView(bytes.buffer)
    const directorySize = view.getUint32(bytes.length - 22 + 12, true)
    let at = bytes.length - 22 - directorySize
    for (let index = 0; index < 2; index += 1) {
      view.setUint32(at + 24, 0, true)
      at += 46 + view.getUint16(at + 28, true)
    }

    const original = LIMITS.uncompressedBytes
    ;(LIMITS as { uncompressedBytes: number }).uncompressedBytes = 10
    try {
      const zip = readZip(bytes)
      expect((await zip.read('a')).length).toBe(6)
      await expect(zip.read('b')).rejects.toThrow(/uncompressed size limit/)
    } finally {
      ;(LIMITS as { uncompressedBytes: number }).uncompressedBytes = original
    }
  })
})

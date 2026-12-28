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

  it('opens a zip64 workbook directory', async () => {
    const zip = readZip(
      buildZip(
        [
          { name: 'xl/workbook.xml', data: '<workbook/>' },
          { name: 'xl/worksheets/sheet1.xml', data: '<worksheet/>' },
        ],
        { zip64: true },
      ),
    )

    expect([...zip.entries.keys()]).toEqual(['xl/workbook.xml', 'xl/worksheets/sheet1.xml'])
    expect(new TextDecoder().decode(await zip.read('xl/workbook.xml'))).toBe('<workbook/>')
    expect(new TextDecoder().decode(await zip.read('xl/worksheets/sheet1.xml'))).toBe('<worksheet/>')
  })

  it('reads a zip64 entry whose sizes and offset use the extra field', () => {
    const bytes = buildZip([{ name: 'first', data: 'aaa' }, { name: 'second', data: 'bbbb' }], {
      zip64: true,
    })
    const zip = readZip(bytes)
    const first = zip.entries.get('first')!
    const second = zip.entries.get('second')!

    expect(first.size).toBe(3)
    expect(first.compressedSize).toBe(3)
    expect(first.offset).toBe(0)
    expect(second.size).toBe(4)
    expect(second.offset).toBeGreaterThan(0)
  })

  it('refuses a malformed zip64 directory', () => {
    const badLocator = buildZip([{ name: 'a', data: 'x' }], { zip64: true })
    const badLocatorView = new DataView(badLocator.buffer)
    const eocd = badLocator.length - 22
    badLocatorView.setUint32(eocd - 20 + 8, 0x7fffffff, true)
    expect(() => readZip(badLocator)).toThrow(WorkbookError)

    const badRecord = buildZip([{ name: 'a', data: 'x' }], { zip64: true })
    const badRecordView = new DataView(badRecord.buffer)
    const recordAt = badRecordView.getUint32(eocd - 20 + 8, true)
    badRecordView.setUint32(recordAt, 0, true)
    expect(() => readZip(badRecord)).toThrow(WorkbookError)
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

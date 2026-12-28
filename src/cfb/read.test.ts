import { describe, expect, it } from 'vitest'
import { buildCompoundFile } from '../test/cfb-builder'
import { readCompoundFile } from './read'

describe('reading a compound file', () => {
  it('reads a stream whose final sector is shorter than a full sector', () => {
    const data = new Uint8Array(600).map((_, index) => index % 251)
    const bytes = buildCompoundFile([{ name: 'Workbook', data }])
    const truncated = bytes.subarray(0, bytes.length - 400)

    const file = readCompoundFile(truncated)
    const stream = file.read('Workbook')

    expect(stream).toEqual(data)
  })

  it('finds a stream when its name differs only by case', () => {
    const data = new Uint8Array([1, 2, 3, 4])
    const bytes = buildCompoundFile([{ name: 'WORKBOOK', data }])

    const file = readCompoundFile(bytes)
    const stream = file.read('Workbook')

    expect(stream).toEqual(data)
  })

  it('refuses a root entry that declares a size over the limit', () => {
    const bytes = buildCompoundFile([{ name: 'Workbook', data: new Uint8Array([1, 2, 3]) }])
    const view = new DataView(bytes.buffer)
    const directoryAt = (view.getUint32(48, true) + 1) * 512
    view.setUint32(directoryAt + 120, 0xfffffff0, true)

    expect(() => readCompoundFile(bytes)).toThrow(/uncompressed size limit/)
  })

  it('refuses a stream that declares a size over the limit', () => {
    const bytes = buildCompoundFile([{ name: 'Workbook', data: new Uint8Array([1, 2, 3]) }])
    const view = new DataView(bytes.buffer)
    const directoryAt = (view.getUint32(48, true) + 1) * 512
    view.setUint32(directoryAt + 128 + 120, 0xfffffff0, true)

    const file = readCompoundFile(bytes)

    expect(() => file.read('Workbook')).toThrow(/uncompressed size limit/)
  })

  it('refuses a DIFAT chain that repeats a sector', () => {
    const bytes = buildCompoundFile([{ name: 'Workbook', data: new Uint8Array([1, 2, 3]) }])
    const view = new DataView(bytes.buffer)
    view.setUint32(44, 2, true)
    view.setUint32(68, 0, true)
    view.setUint32(72, 4, true)
    bytes.fill(0xff, 512, 1024)
    view.setUint32(1020, 0, true)

    expect(() => readCompoundFile(bytes)).toThrow(/loops/)
  })
})

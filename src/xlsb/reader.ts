import { notAWorkbook } from '../limits'

/** Little-endian field reader over one record payload with bounds checks. */
export class BinaryReader {
  private readonly data: Uint8Array
  private readonly view: DataView
  private at = 0

  constructor(data: Uint8Array) {
    this.data = data
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  }

  get remaining(): number {
    return this.data.length - this.at
  }

  get position(): number {
    return this.at
  }

  private need(count: number): void {
    if (count < 0 || this.at + count > this.data.length) {
      notAWorkbook('one of its binary parts is truncated')
    }
  }

  u8(): number {
    this.need(1)
    return this.data[this.at++]!
  }

  u16(): number {
    this.need(2)
    const value = this.view.getUint16(this.at, true)
    this.at += 2
    return value
  }

  u32(): number {
    this.need(4)
    const value = this.view.getUint32(this.at, true)
    this.at += 4
    return value
  }

  i16(): number {
    this.need(2)
    const value = this.view.getInt16(this.at, true)
    this.at += 2
    return value
  }

  i32(): number {
    this.need(4)
    const value = this.view.getInt32(this.at, true)
    this.at += 4
    return value
  }

  f64(): number {
    this.need(8)
    const value = this.view.getFloat64(this.at, true)
    this.at += 8
    return value
  }

  bytes(count: number): Uint8Array {
    this.need(count)
    const value = this.data.subarray(this.at, this.at + count)
    this.at += count
    return value
  }

  skip(count: number): void {
    this.need(count)
    this.at += count
  }

  seek(at: number): void {
    if (at < 0 || at > this.data.length) notAWorkbook('one of its binary parts is truncated')
    this.at = at
  }

  wideString(): string {
    const length = this.u32()
    const byteLength = length * 2
    this.need(byteLength)
    if (length === 0) return ''
    const value = new TextDecoder('utf-16le', { fatal: false }).decode(
      this.data.subarray(this.at, this.at + byteLength),
    )
    this.at += byteLength
    return value
  }

  nullableWideString(): string {
    const length = this.u32()
    if (length === 0 || length === 0xffffffff) return ''
    const byteLength = length * 2
    this.need(byteLength)
    const value = new TextDecoder('utf-16le', { fatal: false }).decode(
      this.data.subarray(this.at, this.at + byteLength),
    )
    this.at += byteLength
    return value
  }

  richString(): { text: string; runs: { ich: number; ifnt: number }[] } {
    const flags = this.u8()
    const text = this.wideString()
    const runs: { ich: number; ifnt: number }[] = []
    if ((flags & 0x01) !== 0) {
      const count = this.u32()
      if (count > this.remaining / 4) notAWorkbook('one of its binary parts is truncated')
      if (count > 0x7fff) {
        this.skip(count * 4)
        return { text, runs }
      }
      for (let index = 0; index < count; index += 1) {
        runs.push({ ich: this.u16(), ifnt: this.u16() })
      }
    }
    return { text, runs }
  }
}

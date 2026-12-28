import { notAWorkbook } from '../limits'

export type BiffRecord = { id: number; data: Uint8Array }

/**
 * BIFF12 records: a 1-or-2 byte type followed by a 1-to-4 byte length, both
 * using high-bit continuation where a wider value needs it. The cursor reads
 * a record only after checking its header and payload fit the part.
 */
export class BiffRecordCursor {
  private readonly bytes: Uint8Array
  private at = 0

  constructor(bytes: Uint8Array) {
    this.bytes = bytes
  }

  next(): BiffRecord | null {
    if (this.at >= this.bytes.length) return null
    const start = this.at
    if (this.bytes.length - this.at < 2) {
      notAWorkbook('one of its binary parts ends inside a record header')
    }

    const first = this.bytes[this.at++]!
    let id = first & 0x7f
    if ((first & 0x80) !== 0) {
      id |= (this.bytes[this.at++]! & 0x7f) << 7
    }

    let size = 0
    let complete = false
    for (let index = 0; index < 4; index += 1) {
      if (this.at >= this.bytes.length) {
        notAWorkbook('one of its binary parts ends inside a record length')
      }
      const byte = this.bytes[this.at++]!
      size |= (byte & 0x7f) << (7 * index)
      if ((byte & 0x80) === 0) {
        complete = true
        break
      }
    }
    if (!complete) notAWorkbook('one of its binary parts has an oversized record length')

    if (size > this.bytes.length - this.at) {
      notAWorkbook('one of its binary parts declares a record past its end')
    }
    const data = this.bytes.subarray(this.at, this.at + size)
    this.at += size
    if (this.at <= start) notAWorkbook('one of its binary parts has a malformed record')
    return { id, data }
  }
}

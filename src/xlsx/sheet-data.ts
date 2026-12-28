import { COOPERATIVE_TEXT_CHUNK, createYielder, throwIfAborted } from '../cooperative'
import { notAWorkbook } from '../limits'

export type ScannedRow = {
  number: string | null
  hidden: string | null
  height: string | null
  style?: string | null
  customFormat?: string | null
}

export type ScannedCell = {
  reference: string | null
  type: string | null
  style: string | null
  formula: boolean
  hasValue: boolean
  value: string
  inline: string | null
  childCount: number
}

export type ScanOptions = {
  signal?: AbortSignal
}

export type SheetDataRange = {
  /** The worksheet XML with the row data replaced by an empty sheetData element. */
  metadata: string
  /** The [start, end) range of the sheetData contents in the original text. */
  dataStart: number
  dataEnd: number
  /** False when no sheetData tag was found, so the reader falls back to DOM rows. */
  matched: boolean
}

/**
 * Split a worksheet into the small shell the DOM parser still handles and the
 * sheetData contents the scanner walks. A worksheet with no sheetData leaves an
 * empty unmatched range; malformed tags fail as they did through the DOM parser.
 */
export function splitSheetData(text: string): SheetDataRange {
  const pattern = /<(?:[A-Za-z_][\w.-]*:)?sheetData(?=[\s/>])/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    if (insideComment(text, match.index)) continue
    const openStart = match.index
    const tagEnd = findTagEnd(text, openStart, text.length)
    if (tagEnd < 0) invalidXml()
    const openTag = text.slice(openStart, tagEnd + 1)
    attributesOf(openTag)
    if (openTag.endsWith('/>')) {
      return { metadata: text, dataStart: 0, dataEnd: 0, matched: true }
    }

    const name = openTag.slice(1, tagNameEnd(openTag, 1, openTag.length))
    const closing = closingSheetData(text, tagEnd + 1, name)
    if (!closing) invalidXml()
    const metadata = text.slice(0, openStart) + '<sheetData/>' + text.slice(closing.end)
    return { metadata, dataStart: tagEnd + 1, dataEnd: closing.start, matched: true }
  }
  return { metadata: text, dataStart: 0, dataEnd: 0, matched: false }
}

function insideComment(text: string, at: number): boolean {
  const open = text.lastIndexOf('<!--', at)
  if (open < 0) return false
  return text.lastIndexOf('-->', at) < open
}

function closingSheetData(
  text: string,
  from: number,
  name: string,
): { start: number; end: number } | null {
  const opening = `</${name}`
  let at = from
  for (;;) {
    const start = text.indexOf(opening, at)
    if (start < 0) return null
    const after = text.charCodeAt(start + opening.length)
    if (after === 32 || after === 9 || after === 10 || after === 13 || after === 62) {
      const end = skipWhitespace(text, start + opening.length, text.length)
      if (text.charCodeAt(end) !== 62) return null
      return { start, end: end + 1 }
    }
    at = start + opening.length
  }
}

export async function scanSheetData(
  text: string,
  start: number,
  end: number,
  onRow: (row: ScannedRow) => void,
  onCell: (cell: ScannedCell) => void | Promise<void>,
  options: ScanOptions = {},
): Promise<void> {
  if (start >= end) return
  const signal = options.signal
  throwIfAborted(signal)
  const yieldNow = createYielder(signal)

  let at = start
  while (at < end) {
    at = skipWhitespace(text, at, end)
    if (at >= end) break
    if (text.startsWith('<!--', at)) {
      at = skipComment(text, at, end)
      continue
    }
    if (!isTagAt(text, at, 'row')) invalidXml()
    const tagEnd = findTagEnd(text, at, end)
    if (tagEnd < 0) invalidXml()
    const tag = text.slice(at, tagEnd + 1)
    const rowName = text.slice(at + 1, tagNameEnd(text, at + 1, end))
    const rowAttributes = attributesOf(tag)
    const rowStyle = rowAttributes.get('s')
    const rowCustomFormat = rowAttributes.get('customFormat')
    onRow({
      number: rowAttributes.get('r') ?? null,
      hidden: rowAttributes.get('hidden') ?? null,
      height: rowAttributes.get('ht') ?? null,
      ...(rowStyle !== undefined ? { style: rowStyle } : {}),
      ...(rowCustomFormat !== undefined ? { customFormat: rowCustomFormat } : {}),
    })

    if (text.charCodeAt(tagEnd - 1) === 47) {
      at = tagEnd + 1
      const pause = yieldNow()
      if (pause) await pause
      continue
    }

    const rowClose = text.indexOf(`</${rowName}>`, tagEnd + 1)
    if (rowClose < 0 || rowClose > end) invalidXml()
    let cellAt = tagEnd + 1
    while (cellAt < rowClose) {
      cellAt = skipWhitespace(text, cellAt, rowClose)
      if (cellAt >= rowClose) break
      if (text.startsWith('<!--', cellAt)) {
        cellAt = skipComment(text, cellAt, rowClose)
        continue
      }
      if (!isTagAt(text, cellAt, 'c')) invalidXml()
      cellAt = await scanCell(text, cellAt, rowClose, onCell, yieldNow, signal)
      const cellPause = yieldNow()
      if (cellPause) await cellPause
    }
    at = rowClose + `</${rowName}>`.length
    const rowPause = yieldNow()
    if (rowPause) await rowPause
  }
}

async function scanCell(
  text: string,
  start: number,
  limit: number,
  onCell: (cell: ScannedCell) => void | Promise<void>,
  yieldNow: () => Promise<void> | null,
  signal: AbortSignal | undefined,
): Promise<number> {
  const tagEnd = findTagEnd(text, start, limit)
  if (tagEnd < 0) invalidXml()
  const tag = text.slice(start, tagEnd + 1)
  const cellName = text.slice(start + 1, tagNameEnd(text, start + 1, limit))
  const attributes = attributesOf(tag)
  const reference = attributes.get('r') ?? null
  const type = attributes.get('t') ?? null
  const style = attributes.get('s') ?? null
  let formula = false
  let hasValue = false
  let value = ''
  let inline: string | null = null
  let childCount = 0

  const deliver = async () => {
    const pending = onCell({
      reference,
      type,
      style,
      formula,
      hasValue,
      value,
      inline,
      childCount,
    })
    if (pending) await pending
  }

  if (text.charCodeAt(tagEnd - 1) === 47) {
    await deliver()
    return tagEnd + 1
  }

  const close = text.indexOf(`</${cellName}>`, tagEnd + 1)
  if (close < 0 || close > limit) invalidXml()
  let at = tagEnd + 1
  while (at < close) {
    at = skipWhitespace(text, at, close)
    if (at >= close) break
    if (text.startsWith('<!--', at)) {
      at = skipComment(text, at, close)
      const pause = yieldNow()
      if (pause) await pause
      continue
    }
    const pause = yieldNow()
    if (pause) await pause
    if (text.charCodeAt(at) !== 60 || text.charCodeAt(at + 1) === 47) invalidXml()
    const nameEnd = tagNameEnd(text, at + 1, close)
    const rawName = text.slice(at + 1, nameEnd)
    const name = localName(rawName)
    const childTagEnd = findTagEnd(text, at, close)
    if (childTagEnd < 0) invalidXml()
    const selfClosing = text.charCodeAt(childTagEnd - 1) === 47
    attributesOf(text.slice(at, childTagEnd + 1))

    if (name === 'v') {
      childCount += 1
      hasValue = true
      if (selfClosing) {
        value = ''
        at = childTagEnd + 1
      } else {
        const valueEnd = text.indexOf(`</${rawName}>`, childTagEnd + 1)
        if (valueEnd < 0 || valueEnd > close) invalidXml()
        const raw = text.slice(childTagEnd + 1, valueEnd)
        value =
          raw.length > COOPERATIVE_TEXT_CHUNK
            ? await decodeXmlTextAsync(raw, signal)
            : decodeXmlText(raw)
        at = valueEnd + `</${rawName}>`.length
      }
    } else if (name === 'f') {
      formula = true
      childCount += 1
      if (selfClosing) {
        at = childTagEnd + 1
      } else {
        const formulaEnd = text.indexOf(`</${rawName}>`, childTagEnd + 1)
        if (formulaEnd < 0 || formulaEnd > close) invalidXml()
        at = formulaEnd + `</${rawName}>`.length
      }
    } else if (name === 'is') {
      childCount += 1
      if (selfClosing) {
        inline = ''
        at = childTagEnd + 1
      } else {
        const inlineEnd = text.indexOf(`</${rawName}>`, childTagEnd + 1)
        if (inlineEnd < 0 || inlineEnd > close) invalidXml()
        inline = text.slice(childTagEnd + 1, inlineEnd)
        if (inline.length > COOPERATIVE_TEXT_CHUNK) await validateXmlFragmentAsync(inline, signal)
        else validateXmlFragment(inline)
        at = inlineEnd + `</${rawName}>`.length
      }
    } else {
      childCount += 1
      at = skipElement(text, rawName, childTagEnd, selfClosing, close)
    }
  }

  await deliver()
  return close + `</${cellName}>`.length
}

function skipElement(
  text: string,
  name: string,
  tagEnd: number,
  selfClosing: boolean,
  limit: number,
): number {
  if (selfClosing) return tagEnd + 1
  const close = `</${name}>`
  let at = tagEnd + 1
  let depth = 1
  while (depth > 0) {
    const nextOpen = text.indexOf(`<${name}`, at)
    const nextClose = text.indexOf(close, at)
    if (nextClose < 0 || nextClose > limit) invalidXml()
    if (nextOpen >= 0 && nextOpen < nextClose) {
      const openEnd = findTagEnd(text, nextOpen, limit)
      if (openEnd < 0) invalidXml()
      if (text.charCodeAt(openEnd - 1) !== 47) depth += 1
      at = openEnd + 1
    } else {
      depth -= 1
      at = nextClose + close.length
    }
  }
  return at
}

export function localName(name: string): string {
  const colon = name.lastIndexOf(':')
  return colon < 0 ? name : name.slice(colon + 1)
}

export function isTagAt(text: string, at: number, name: string): boolean {
  if (text.charCodeAt(at) !== 60) return false
  let end = at + 1
  while (end < text.length) {
    const code = text.charCodeAt(end)
    if (code === 32 || code === 9 || code === 10 || code === 13 || code === 62 || code === 47) break
    end += 1
  }
  if (localName(text.slice(at + 1, end)) !== name) return false
  const next = text.charCodeAt(end)
  return next === 32 || next === 9 || next === 10 || next === 13 || next === 62 || next === 47
}

export function tagNameEnd(text: string, at: number, limit: number): number {
  let end = at
  while (end < limit) {
    const code = text.charCodeAt(end)
    if (code === 32 || code === 9 || code === 10 || code === 13 || code === 62 || code === 47) break
    end += 1
  }
  if (end === at) invalidXml()
  return end
}

export function findTagEnd(text: string, start: number, limit: number): number {
  let quote = 0
  for (let at = start + 1; at < limit; at += 1) {
    const code = text.charCodeAt(at)
    if (quote !== 0) {
      if (code === quote) quote = 0
    } else if (code === 34 || code === 39) {
      quote = code
    } else if (code === 62) {
      return at
    }
  }
  return -1
}

export function skipWhitespace(text: string, at: number, limit: number): number {
  let next = at
  while (next < limit) {
    const code = text.charCodeAt(next)
    if (code !== 32 && code !== 9 && code !== 10 && code !== 13) break
    next += 1
  }
  return next
}

export function skipComment(text: string, at: number, limit: number): number {
  const end = text.indexOf('-->', at + 4)
  if (end < 0 || end > limit) invalidXml()
  return end + 3
}

export function attributesOf(tag: string): Map<string, string> {
  const found = new Map<string, string>()
  let at = 1
  const length = tag.length
  while (at < length) {
    const code = tag.charCodeAt(at)
    if (isSpace(code)) break
    if (code === 47) {
      if (tag.charCodeAt(at + 1) !== 62) invalidXml()
      return found
    }
    if (code === 62) return found
    at += 1
  }
  while (at < length) {
    at = skipWhitespace(tag, at, length)
    if (at >= length) break
    const code = tag.charCodeAt(at)
    if (code === 62) break
    if (code === 47) {
      if (tag.charCodeAt(at + 1) !== 62) invalidXml()
      break
    }
    const nameStart = at
    while (at < length) {
      const current = tag.charCodeAt(at)
      if (isSpace(current) || current === 61 || current === 62 || current === 47) break
      at += 1
    }
    if (at === nameStart) invalidXml()
    const name = tag.slice(nameStart, at)
    at = skipWhitespace(tag, at, length)
    if (tag.charCodeAt(at) !== 61) invalidXml()
    at += 1
    at = skipWhitespace(tag, at, length)
    const quote = tag.charCodeAt(at)
    if (quote !== 34 && quote !== 39) invalidXml()
    const valueStart = at + 1
    const valueEnd = tag.indexOf(quote === 34 ? '"' : "'", valueStart)
    if (valueEnd < 0) invalidXml()
    if (found.has(name)) invalidXml()
    found.set(name, decodeXmlText(tag.slice(valueStart, valueEnd)))
    at = valueEnd + 1
  }
  return found
}

function isSpace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13
}

export function attributeInTag(tag: string, name: string): string | null {
  return attributesOf(tag).get(name) ?? null
}

export function validateXmlFragment(xml: string): void {
  const stack: string[] = []
  let at = 0
  while (at < xml.length) {
    const lt = xml.indexOf('<', at)
    if (lt < 0) {
      decodeEntities(xml.slice(at))
      break
    }
    decodeEntities(xml.slice(at, lt))
    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4)
      if (end < 0) invalidXml()
      at = end + 3
      continue
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      if (end < 0) invalidXml()
      at = end + 3
      continue
    }
    if (xml.startsWith('<?', lt)) {
      const end = xml.indexOf('?>', lt + 2)
      if (end < 0) invalidXml()
      at = end + 2
      continue
    }
    if (xml.startsWith('</', lt)) {
      const nameEnd = tagNameEnd(xml, lt + 2, xml.length)
      const name = xml.slice(lt + 2, nameEnd)
      const end = skipWhitespace(xml, nameEnd, xml.length)
      if (xml.charCodeAt(end) !== 62) invalidXml()
      if (stack.pop() !== name) invalidXml()
      at = end + 1
      continue
    }
    if (xml.startsWith('<!', lt)) invalidXml()
    const nameEnd = tagNameEnd(xml, lt + 1, xml.length)
    const name = xml.slice(lt + 1, nameEnd)
    const tagEnd = findTagEnd(xml, lt, xml.length)
    if (tagEnd < 0) invalidXml()
    const tag = xml.slice(lt, tagEnd + 1)
    attributesOf(tag)
    const selfClosing = xml.charCodeAt(tagEnd - 1) === 47
    if (!selfClosing) stack.push(name)
    at = tagEnd + 1
  }
  if (stack.length !== 0) invalidXml()
}

const XSTRING_ESCAPE = /_x([0-9a-fA-F]{4})_/g

/** Decodes the `_xHHHH_` escapes OOXML uses for characters outside XML's range. */
export function decodeEscapedText(text: string): string {
  if (!text.includes('_x')) return text
  return text.replace(XSTRING_ESCAPE, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  )
}

export async function decodeEscapedTextAsync(
  text: string,
  signal?: AbortSignal,
): Promise<string> {
  if (text.length <= COOPERATIVE_TEXT_CHUNK) return decodeEscapedText(text)
  if (!text.includes('_x')) return text
  const yieldNow = createYielder(signal, 1)
  const parts: string[] = []
  let at = 0
  let count = 0
  while (at < text.length) {
    throwIfAborted(signal)
    const match = text.indexOf('_x', at)
    if (match < 0) {
      parts.push(text.slice(at))
      break
    }
    if (match + 7 <= text.length && isHex4(text, match + 2) && text.charCodeAt(match + 6) === 95) {
      parts.push(text.slice(at, match))
      parts.push(String.fromCharCode(Number.parseInt(text.slice(match + 2, match + 6), 16)))
      at = match + 7
    } else {
      parts.push(text.slice(at, match + 2))
      at = match + 2
    }
    count += 1
    if (count >= 1024) {
      count = 0
      const pause = yieldNow()
      if (pause) await pause
    }
  }
  return parts.join('')
}

function isHex4(text: string, at: number): boolean {
  for (let index = 0; index < 4; index += 1) {
    const code = text.charCodeAt(at + index)
    const digit = code >= 48 && code <= 57
    const lower = code >= 97 && code <= 102
    const upper = code >= 65 && code <= 70
    if (!digit && !lower && !upper) return false
  }
  return true
}

export function decodeXmlText(raw: string): string {
  const text = raw.includes('\r') ? raw.replace(/\r\n?/g, '\n') : raw
  if (!text.includes('&') && !text.includes('<')) return text
  let out = ''
  let at = 0
  while (at < text.length) {
    const next = text.indexOf('<', at)
    if (next < 0) {
      out += decodeEntities(text.slice(at))
      break
    }
    out += decodeEntities(text.slice(at, next))
    if (text.startsWith('<!--', next)) {
      const end = text.indexOf('-->', next + 4)
      if (end < 0) invalidXml()
      at = end + 3
      continue
    }
    if (text.startsWith('<![CDATA[', next)) {
      const end = text.indexOf(']]>', next + 9)
      if (end < 0) invalidXml()
      out += text.slice(next + 9, end)
      at = end + 3
      continue
    }
    invalidXml()
  }
  return out
}

function decodeEntities(raw: string): string {
  if (!raw.includes('&')) return raw
  let out = ''
  let at = 0
  while (at < raw.length) {
    const amp = raw.indexOf('&', at)
    if (amp < 0) {
      out += raw.slice(at)
      break
    }
    out += raw.slice(at, amp)
    const semi = raw.indexOf(';', amp + 1)
    if (semi < 0) invalidXml()
    out += decodeEntity(raw.slice(amp + 1, semi))
    at = semi + 1
  }
  return out
}

function decodeEntity(body: string): string {
  switch (body) {
    case 'amp':
      return '&'
    case 'lt':
      return '<'
    case 'gt':
      return '>'
    case 'quot':
      return '"'
    case 'apos':
      return "'"
    default:
      break
  }
  if (body.startsWith('#x')) {
    const digits = body.slice(2)
    if (!/^[0-9a-fA-F]+$/.test(digits)) invalidXml()
    return characterOf(Number.parseInt(digits, 16))
  }
  if (body.startsWith('#')) {
    const digits = body.slice(1)
    if (!/^[0-9]+$/.test(digits)) invalidXml()
    return characterOf(Number.parseInt(digits, 10))
  }
  invalidXml()
}

function characterOf(code: number): string {
  if (!validCodePoint(code)) invalidXml()
  return String.fromCodePoint(code)
}

function validCodePoint(code: number): boolean {
  return (
    code === 0x9 ||
    code === 0xa ||
    code === 0xd ||
    (code >= 0x20 && code <= 0xd7ff) ||
    (code >= 0xe000 && code <= 0xfffd) ||
    (code >= 0x10000 && code <= 0x10ffff)
  )
}

export async function validateXmlFragmentAsync(
  xml: string,
  signal?: AbortSignal,
): Promise<void> {
  if (xml.length <= COOPERATIVE_TEXT_CHUNK) {
    validateXmlFragment(xml)
    return
  }
  const yieldNow = createYielder(signal, 1)
  const stack: string[] = []
  let at = 0
  while (at < xml.length) {
    throwIfAborted(signal)
    const lt = xml.indexOf('<', at)
    if (lt < 0) {
      await validateEntitiesAsync(xml, at, xml.length, yieldNow, signal)
      break
    }
    if (lt > at) await validateEntitiesAsync(xml, at, lt, yieldNow, signal)
    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4)
      if (end < 0) invalidXml()
      at = end + 3
    } else if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      if (end < 0) invalidXml()
      at = end + 3
    } else if (xml.startsWith('<?', lt)) {
      const end = xml.indexOf('?>', lt + 2)
      if (end < 0) invalidXml()
      at = end + 2
    } else if (xml.startsWith('</', lt)) {
      const nameEnd = tagNameEnd(xml, lt + 2, xml.length)
      const name = xml.slice(lt + 2, nameEnd)
      const end = skipWhitespace(xml, nameEnd, xml.length)
      if (xml.charCodeAt(end) !== 62) invalidXml()
      if (stack.pop() !== name) invalidXml()
      at = end + 1
    } else if (xml.startsWith('<!', lt)) {
      invalidXml()
    } else {
      const nameEnd = tagNameEnd(xml, lt + 1, xml.length)
      const name = xml.slice(lt + 1, nameEnd)
      const tagEnd = findTagEnd(xml, lt, xml.length)
      if (tagEnd < 0) invalidXml()
      attributesOf(xml.slice(lt, tagEnd + 1))
      const selfClosing = xml.charCodeAt(tagEnd - 1) === 47
      if (!selfClosing) stack.push(name)
      at = tagEnd + 1
    }
    const pause = yieldNow()
    if (pause) await pause
  }
  if (stack.length !== 0) invalidXml()
}

async function validateEntitiesAsync(
  text: string,
  start: number,
  end: number,
  yieldNow: () => Promise<void> | null,
  signal: AbortSignal | undefined,
): Promise<void> {
  let at = start
  let count = 0
  while (at < end) {
    const amp = text.indexOf('&', at)
    if (amp < 0 || amp >= end) return
    const semi = text.indexOf(';', amp + 1)
    if (semi < 0 || semi >= end) invalidXml()
    decodeEntity(text.slice(amp + 1, semi))
    at = semi + 1
    count += 1
    if (count >= 1024) {
      count = 0
      throwIfAborted(signal)
      const pause = yieldNow()
      if (pause) await pause
    }
  }
}

export async function decodeXmlTextAsync(
  raw: string,
  signal?: AbortSignal,
): Promise<string> {
  if (raw.length <= COOPERATIVE_TEXT_CHUNK) return decodeXmlText(raw)
  const yieldNow = createYielder(signal, 1)
  const parts: string[] = []
  let at = 0
  while (at < raw.length) {
    throwIfAborted(signal)
    let end = Math.min(raw.length, at + COOPERATIVE_TEXT_CHUNK)
    if (end < raw.length) {
      end = safeTextCut(raw, at, end)
      if (end <= at) end = pastConstruct(raw, at)
      if (end < raw.length && raw.charCodeAt(end - 1) === 13) end -= 1
      if (end <= at) end = Math.min(raw.length, at + COOPERATIVE_TEXT_CHUNK)
    }
    parts.push(decodeXmlText(raw.slice(at, end)))
    at = end
    if (at < raw.length) {
      const pause = yieldNow()
      if (pause) await pause
    }
  }
  return parts.join('')
}

function safeTextCut(text: string, start: number, end: number): number {
  const chunk = text.slice(start, end)
  let at = 0
  while (at < chunk.length) {
    const amp = chunk.indexOf('&', at)
    const lt = chunk.indexOf('<', at)
    const next = amp < 0 ? lt : lt < 0 ? amp : Math.min(amp, lt)
    if (next < 0) return end
    if (next === amp) {
      const semi = chunk.indexOf(';', next + 1)
      if (semi < 0) return start + next
      at = semi + 1
    } else if (chunk.startsWith('<!--', next)) {
      const close = chunk.indexOf('-->', next + 4)
      if (close < 0) return start + next
      at = close + 3
    } else if (chunk.startsWith('<![CDATA[', next)) {
      const close = chunk.indexOf(']]>', next + 9)
      if (close < 0) return start + next
      at = close + 3
    } else {
      return end
    }
  }
  return end
}

function pastConstruct(text: string, at: number): number {
  if (text.startsWith('<!--', at)) {
    const close = text.indexOf('-->', at + 4)
    return close < 0 ? text.length : close + 3
  }
  if (text.startsWith('<![CDATA[', at)) {
    const close = text.indexOf(']]>', at + 9)
    return close < 0 ? text.length : close + 3
  }
  if (text.charCodeAt(at) === 38) {
    const semi = text.indexOf(';', at + 1)
    return semi < 0 ? text.length : semi + 1
  }
  return Math.min(text.length, at + COOPERATIVE_TEXT_CHUNK)
}

function invalidXml(): never {
  notAWorkbook('one of its parts is not valid XML')
}

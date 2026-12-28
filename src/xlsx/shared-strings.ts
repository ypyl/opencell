import { COOPERATIVE_TEXT_CHUNK, createYielder, throwIfAborted } from '../cooperative'
import { LIMITS, notAWorkbook, overLimit } from '../limits'
import type { TextRun } from '../model/types'
import { resolveColor, type ThemeScheme } from './theme'
import {
  attributeInTag,
  attributesOf,
  decodeEscapedText,
  decodeEscapedTextAsync,
  decodeXmlText,
  decodeXmlTextAsync,
  findTagEnd,
  isTagAt,
  localName,
  skipComment,
  skipWhitespace,
  tagNameEnd,
  validateXmlFragment,
  validateXmlFragmentAsync,
} from './sheet-data'
import { refuseDoctype } from './xml'

export type Shared = { text: string; runs: TextRun[] | null }

const XML_PREFIX = '(?:[A-Za-z_][\\w.-]*:)?'

/**
 * Reads the shared-string table without building a DOM over the whole part.
 * The scanner yields between entries so a large table stays cooperative.
 */
export async function readSharedStrings(
  xml: string,
  theme: ThemeScheme,
  signal?: AbortSignal,
): Promise<Shared[]> {
  throwIfAborted(signal)
  refuseDoctype(xml)
  const items: Shared[] = []
  const length = xml.length
  const yieldNow = createYielder(signal)

  let at = xml.charCodeAt(0) === 0xfeff ? 1 : 0
  for (;;) {
    at = skipWhitespace(xml, at, length)
    if (xml.startsWith('<?', at)) {
      const end = xml.indexOf('?>', at + 2)
      if (end < 0) invalidXml()
      at = end + 2
      continue
    }
    if (xml.startsWith('<!--', at)) {
      at = skipComment(xml, at, length)
      continue
    }
    break
  }
  if (!isTagAt(xml, at, 'sst')) invalidXml()
  const rootEnd = findTagEnd(xml, at, length)
  if (rootEnd < 0) invalidXml()
  const rootName = xml.slice(at + 1, tagNameEnd(xml, at + 1, length))
  attributesOf(xml.slice(at, rootEnd + 1))
  if (xml.charCodeAt(rootEnd - 1) === 47) {
    checkTrailing(xml, rootEnd + 1, length)
    return items
  }

  at = rootEnd + 1
  let closed = false
  while (at < length) {
    at = skipWhitespace(xml, at, length)
    if (at >= length) break
    if (xml.startsWith('<!--', at)) {
      at = skipComment(xml, at, length)
      continue
    }
    if (xml.startsWith('</', at)) {
      const nameEnd = tagNameEnd(xml, at + 2, length)
      if (xml.slice(at + 2, nameEnd) !== rootName) invalidXml()
      const end = skipWhitespace(xml, nameEnd, length)
      if (xml.charCodeAt(end) !== 62) invalidXml()
      at = end + 1
      closed = true
      break
    }
    if (xml.charCodeAt(at) !== 60) {
      const next = xml.indexOf('<', at)
      if (next < 0) invalidXml()
      decodeXmlText(xml.slice(at, next))
      at = next
      continue
    }
    const tagEnd = findTagEnd(xml, at, length)
    if (tagEnd < 0) invalidXml()
    const nameEnd = tagNameEnd(xml, at + 1, length)
    const name = xml.slice(at + 1, nameEnd)
    attributesOf(xml.slice(at, tagEnd + 1))
    const selfClosing = xml.charCodeAt(tagEnd - 1) === 47
    let inner = ''
    if (selfClosing) {
      at = tagEnd + 1
    } else {
      const close = matchingClose(xml, tagEnd + 1, length, name)
      if (!close) invalidXml()
      inner = xml.slice(tagEnd + 1, close.start)
      if (inner.length > COOPERATIVE_TEXT_CHUNK) await validateXmlFragmentAsync(inner, signal)
      else validateXmlFragment(inner)
      at = close.end
    }

    if (localName(name) === 'si') {
      if (items.length >= LIMITS.sharedStrings) overLimit('shared string', LIMITS.sharedStrings)
      items.push(
        inner.length > COOPERATIVE_TEXT_CHUNK
          ? await richTextFromXmlAsync(inner, theme, signal)
          : richTextFromXml(inner, theme),
      )
      const pause = yieldNow()
      if (pause) await pause
    }
  }
  throwIfAborted(signal)
  if (!closed) invalidXml()
  checkTrailing(xml, at, length)
  return items
}

function matchingClose(
  text: string,
  from: number,
  limit: number,
  name: string,
): { start: number; end: number } | null {
  let at = from
  let depth = 1
  while (at < limit) {
    const lt = text.indexOf('<', at)
    if (lt < 0) return null
    if (text.startsWith('<!--', lt)) {
      const end = text.indexOf('-->', lt + 4)
      if (end < 0 || end > limit) return null
      at = end + 3
      continue
    }
    if (text.startsWith('<![CDATA[', lt)) {
      const end = text.indexOf(']]>', lt + 9)
      if (end < 0 || end > limit) return null
      at = end + 3
      continue
    }
    if (text.startsWith('<?', lt)) {
      const end = text.indexOf('?>', lt + 2)
      if (end < 0 || end > limit) return null
      at = end + 2
      continue
    }
    if (text.startsWith('</', lt)) {
      const nameEnd = tagNameEnd(text, lt + 2, limit)
      const tagEnd = findTagEnd(text, lt, limit)
      if (tagEnd < 0) return null
      if (text.slice(lt + 2, nameEnd) === name) {
        const end = skipWhitespace(text, nameEnd, limit)
        if (text.charCodeAt(end) !== 62) return null
        depth -= 1
        if (depth === 0) return { start: lt, end: end + 1 }
        at = end + 1
      } else {
        at = tagEnd + 1
      }
      continue
    }
    const tagEnd = findTagEnd(text, lt, limit)
    if (tagEnd < 0) return null
    const nameEnd = tagNameEnd(text, lt + 1, limit)
    if (text.slice(lt + 1, nameEnd) === name && text.charCodeAt(tagEnd - 1) !== 47) {
      depth += 1
    }
    at = tagEnd + 1
  }
  return null
}

function checkTrailing(text: string, from: number, limit: number): void {
  let at = from
  while (at < limit) {
    at = skipWhitespace(text, at, limit)
    if (at >= limit) return
    if (text.startsWith('<!--', at)) {
      at = skipComment(text, at, limit)
      continue
    }
    if (text.startsWith('<?', at)) {
      const end = text.indexOf('?>', at + 2)
      if (end < 0 || end >= limit) invalidXml()
      at = end + 2
      continue
    }
    invalidXml()
  }
}

/** Inline rich text from raw `<is>` or `<si>` contents. */
export function richTextFromXml(xml: string, theme: ThemeScheme): Shared {
  const cleaned = xml.replace(
    new RegExp(`<${XML_PREFIX}rPh(?:\\s[^>]*)?>[\\s\\S]*?</${XML_PREFIX}rPh>`, 'g'),
    '',
  )
  const runs: string[] = []
  const runPattern = new RegExp(`<${XML_PREFIX}r(?:\\s[^>]*)?>([\\s\\S]*?)</${XML_PREFIX}r>`, 'g')
  let match: RegExpExecArray | null
  while ((match = runPattern.exec(cleaned)) !== null) runs.push(match[1])

  if (runs.length === 0) {
    return { text: inlineText(cleaned), runs: null }
  }

  const parsed: TextRun[] = runs.map((run) => {
    const properties = new RegExp(
      `<${XML_PREFIX}rPr(?:\\s[^>]*)?>([\\s\\S]*?)</${XML_PREFIX}rPr>`,
    ).exec(run)?.[1]
    const text = inlineText(run)
    if (!properties) return { text }
    return { text, ...parseRunProperties(properties, theme) }
  })

  const text = parsed.map((run) => run.text).join('')
  return { text, runs: parsed.length > 1 ? parsed : null }
}

export async function richTextFromXmlAsync(
  xml: string,
  theme: ThemeScheme,
  signal?: AbortSignal,
): Promise<Shared> {
  if (xml.length <= COOPERATIVE_TEXT_CHUNK) return richTextFromXml(xml, theme)
  const yieldNow = createYielder(signal)
  const plain: string[] = []
  const runs: TextRun[] = []
  const length = xml.length
  let at = 0
  while (at < length) {
    throwIfAborted(signal)
    const lt = xml.indexOf('<', at)
    if (lt < 0) break
    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4)
      at = end < 0 ? length : end + 3
      continue
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9)
      at = end < 0 ? length : end + 3
      continue
    }
    if (xml.startsWith('</', lt)) {
      const end = xml.indexOf('>', lt + 2)
      at = end < 0 ? length : end + 1
      continue
    }
    const nameEnd = tagNameEnd(xml, lt + 1, length)
    const rawName = xml.slice(lt + 1, nameEnd)
    const name = localName(rawName)
    const tagEnd = findTagEnd(xml, lt, length)
    if (tagEnd < 0) break
    const selfClosing = xml.charCodeAt(tagEnd - 1) === 47

    if (name === 'rPh') {
      if (selfClosing) {
        at = tagEnd + 1
      } else {
        const close = matchingClose(xml, tagEnd + 1, length, rawName)
        at = close ? close.end : length
      }
    } else if (name === 'r') {
      if (selfClosing) {
        at = tagEnd + 1
      } else {
        const close = matchingClose(xml, tagEnd + 1, length, rawName)
        if (!close) break
        runs.push(await parseRunAsync(xml, tagEnd + 1, close.start, theme, signal))
        at = close.end
      }
    } else if (name === 't') {
      if (selfClosing) {
        at = tagEnd + 1
      } else {
        const close = matchingClose(xml, tagEnd + 1, length, rawName)
        if (!close) break
        const raw = xml.slice(tagEnd + 1, close.start)
        plain.push(await decodeTextAsync(raw, signal))
        at = close.end
      }
    } else {
      at = tagEnd + 1
    }
    const pause = yieldNow()
    if (pause) await pause
  }

  if (runs.length === 0) return { text: plain.join(''), runs: null }
  return { text: runs.map((run) => run.text).join(''), runs: runs.length > 1 ? runs : null }
}

async function parseRunAsync(
  xml: string,
  start: number,
  end: number,
  theme: ThemeScheme,
  signal: AbortSignal | undefined,
): Promise<TextRun> {
  const yieldNow = createYielder(signal)
  const parts: string[] = []
  let properties: string | null = null
  let at = start
  while (at < end) {
    throwIfAborted(signal)
    const lt = xml.indexOf('<', at)
    if (lt < 0 || lt >= end) break
    if (xml.startsWith('<!--', lt)) {
      const close = xml.indexOf('-->', lt + 4)
      at = close < 0 || close >= end ? end : close + 3
      continue
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const close = xml.indexOf(']]>', lt + 9)
      at = close < 0 || close >= end ? end : close + 3
      continue
    }
    if (xml.startsWith('</', lt)) {
      const tagEnd = findTagEnd(xml, lt, end)
      at = tagEnd < 0 ? end : tagEnd + 1
      continue
    }
    const nameEnd = tagNameEnd(xml, lt + 1, end)
    const rawName = xml.slice(lt + 1, nameEnd)
    const name = localName(rawName)
    const tagEnd = findTagEnd(xml, lt, end)
    if (tagEnd < 0) break
    const selfClosing = xml.charCodeAt(tagEnd - 1) === 47
    if (name === 'rPh') {
      if (selfClosing) {
        at = tagEnd + 1
      } else {
        const close = matchingClose(xml, tagEnd + 1, end, rawName)
        at = close ? close.end : end
      }
    } else if (name === 'rPr' && !selfClosing) {
      const close = matchingClose(xml, tagEnd + 1, end, rawName)
      if (close) {
        if (properties === null) properties = xml.slice(tagEnd + 1, close.start)
        at = close.end
      } else {
        at = tagEnd + 1
      }
    } else if (name === 't' && !selfClosing) {
      const close = matchingClose(xml, tagEnd + 1, end, rawName)
      if (!close) break
      parts.push(await decodeTextAsync(xml.slice(tagEnd + 1, close.start), signal))
      at = close.end
    } else {
      at = tagEnd + 1
    }
    const pause = yieldNow()
    if (pause) await pause
  }
  const text = parts.join('')
  if (properties === null) return { text }
  return { text, ...parseRunProperties(properties, theme) }
}

async function decodeTextAsync(raw: string, signal?: AbortSignal): Promise<string> {
  const text = await decodeXmlTextAsync(raw, signal)
  return text.length > COOPERATIVE_TEXT_CHUNK
    ? decodeEscapedTextAsync(text, signal)
    : decodeEscapedText(text)
}

function parseRunProperties(
  properties: string,
  theme: ThemeScheme,
): Omit<TextRun, 'text'> {
  const flag = (name: string) => {
    const tag = inlineTag(properties, name)
    if (!tag) return undefined
    const value = attributeInTag(tag, 'val')
    return value === null || isOn(value)
  }
  const sizeTag = inlineTag(properties, 'sz')
  const size = Number(sizeTag ? attributeInTag(sizeTag, 'val') : Number.NaN)
  const colorTag = inlineTag(properties, 'color')
  const color = colorTag
    ? resolveColor(
        {
          rgb: attributeInTag(colorTag, 'rgb') ?? undefined,
          theme: attributeInTag(colorTag, 'theme') ?? undefined,
          indexed: attributeInTag(colorTag, 'indexed') ?? undefined,
          tint: attributeInTag(colorTag, 'tint') ?? undefined,
        },
        theme,
      )
    : null

  const underlineTag = inlineTag(properties, 'u')
  const underlineValue = underlineTag ? attributeInTag(underlineTag, 'val') : null
  const underline =
    underlineTag === null
      ? undefined
      : underlineValue === null || underlineValue === 'single' || underlineValue === '1' || underlineValue === 'true'
        ? true
        : underlineValue === 'double'
          ? true
          : underlineValue === 'singleAccounting' || underlineValue === 'doubleAccounting'
            ? true
            : false
  const underlineStyle =
    underlineTag === null
      ? undefined
      : underlineValue === 'double'
        ? ('double' as const)
        : underlineValue === 'singleAccounting'
          ? ('singleAccounting' as const)
          : underlineValue === 'doubleAccounting'
            ? ('doubleAccounting' as const)
            : underlineValue === null || underlineValue === 'single' || underlineValue === '1' || underlineValue === 'true'
              ? ('single' as const)
              : undefined
  const nameTag = inlineTag(properties, 'rFont') ?? inlineTag(properties, 'name')
  const family = nameTag ? attributeInTag(nameTag, 'val') : null
  const vertAlignTag = inlineTag(properties, 'vertAlign')
  const vertAlignValue = vertAlignTag ? attributeInTag(vertAlignTag, 'val') : null
  return {
    bold: flag('b'),
    italic: flag('i'),
    underline,
    ...(underlineStyle ? { underlineStyle } : {}),
    strike: flag('strike') ?? undefined,
    size: Number.isFinite(size) && size > 0 ? size : undefined,
    color: color ?? undefined,
    ...(family ? { family } : {}),
    ...(vertAlignValue === 'superscript' || vertAlignValue === 'subscript' ? { vertAlign: vertAlignValue } : {}),
  }
}

function inlineText(xml: string): string {
  let text = ''
  const pattern = new RegExp(`<${XML_PREFIX}t(?=[\\s/>])[^>]*>([\\s\\S]*?)</${XML_PREFIX}t>`, 'g')
  let match: RegExpExecArray | null
  while ((match = pattern.exec(xml)) !== null) text += decodeEscapedText(decodeXmlText(match[1]))
  return text
}

function inlineTag(properties: string, name: string): string | null {
  const pattern = new RegExp(`<${XML_PREFIX}${name}(?=[\\s/>])[^>]*>`)
  return pattern.exec(properties)?.[0] ?? null
}

function isOn(value: string | null | undefined): boolean {
  return value === '1' || value === 'true'
}

function invalidXml(): never {
  notAWorkbook('one of its parts is not valid XML')
}

import { createYielder, throwIfAborted } from '../cooperative'
import { NAMED_ENTITIES } from './entities'

export type HtmlText = {
  kind: 'text'
  data: string
  parentElement: HtmlElement | null
}

export class HtmlElement {
  readonly kind = 'element' as const
  readonly attributes = new Map<string, string>()
  readonly children: HtmlElement[] = []
  readonly childNodes: Array<HtmlElement | HtmlText> = []
  parentElement: HtmlElement | null

  constructor(readonly tagName: string, parent: HtmlElement | null) {
    this.parentElement = parent
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name.toLowerCase()) ?? null
  }

  get textContent(): string {
    let text = ''
    const stack: Array<HtmlElement | HtmlText> = [...this.childNodes].reverse()
    while (stack.length > 0) {
      const node = stack.pop()!
      if (node.kind === 'text') {
        text += node.data
        continue
      }
      for (let index = node.childNodes.length - 1; index >= 0; index -= 1) {
        stack.push(node.childNodes[index]!)
      }
    }
    return text
  }

  append(node: HtmlElement | HtmlText): void {
    node.parentElement = this
    this.childNodes.push(node)
    if (node.kind === 'element') this.children.push(node)
  }

  closest(tagName: string): HtmlElement | null {
    const wanted = tagName.toLowerCase()
    if (this.tagName === wanted) return this
    let parent = this.parentElement
    while (parent) {
      if (parent.tagName === wanted) return parent
      parent = parent.parentElement
    }
    return null
  }

  querySelector(selector: string): HtmlElement | null {
    return this.querySelectorAll(selector)[0] ?? null
  }

  querySelectorAll(selector: string): HtmlElement[] {
    const parts = compileSelector(selector)
    const found: HtmlElement[] = []
    const stack: HtmlElement[] = [...this.children].reverse()
    while (stack.length > 0) {
      const node = stack.pop()!
      if (parts.some((part) => matchesSelector(node, part))) found.push(node)
      for (let index = node.children.length - 1; index >= 0; index -= 1) {
        stack.push(node.children[index]!)
      }
    }
    return found
  }
}

type SelectorPart = { tag?: string; attribute?: string; className?: string }

const selectorCache = new Map<string, SelectorPart[]>()

function compileSelector(selector: string): SelectorPart[] {
  const cached = selectorCache.get(selector)
  if (cached) return cached
  const parts = selector.split(',').map((raw) => {
    let rest = raw.trim()
    const part: SelectorPart = {}
    const tag = /^[a-z][a-z0-9-]*/i.exec(rest)
    if (tag) {
      part.tag = tag[0].toLowerCase()
      rest = rest.slice(tag[0].length)
    }
    const attribute = /^\[([a-z0-9:-]+)\]/i.exec(rest)
    if (attribute) {
      part.attribute = attribute[1]!.toLowerCase()
      rest = rest.slice(attribute[0].length)
    }
    const className = /^\.([a-z0-9_-]+)/i.exec(rest)
    if (className) {
      part.className = className[1]!.toLowerCase()
      rest = rest.slice(className[0].length)
    }
    return { ...part, ...(rest ? { tag: rest.toLowerCase() } : {}) }
  })
  selectorCache.set(selector, parts)
  return parts
}

function matchesSelector(element: HtmlElement, part: SelectorPart): boolean {
  if (part.tag && element.tagName !== part.tag) return false
  if (part.attribute && !element.attributes.has(part.attribute)) return false
  if (part.className) {
    const classes = (element.attributes.get('class') ?? '').toLowerCase().split(/\s+/)
    if (!classes.includes(part.className)) return false
  }
  return true
}

const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

const IMPLIED_CLOSES: Record<string, readonly string[]> = {
  td: ['td', 'th'],
  th: ['td', 'th'],
  tr: ['td', 'th', 'tr'],
  li: ['li'],
  p: ['p'],
  option: ['option'],
}

const RAW_TEXT_ELEMENTS = new Set(['script', 'style'])

/**
 * Parses an HTML export into a small tree while yielding between tokens, so a
 * large export does not block the page. It accepts the HTML an Excel export
 * writes: comments and declarations, raw style/script text, entities, void
 * elements, implicit table closes and nested tables.
 */
export async function parseHtml(text: string, signal?: AbortSignal): Promise<HtmlElement> {
  throwIfAborted(signal)
  const root = new HtmlElement('#document', null)
  const stack: HtmlElement[] = [root]
  const yieldNow = createYielder(signal)
  const length = text.length
  let at = 0

  const appendText = (data: string, decode = true) => {
    if (!data) return
    const parent = stack[stack.length - 1]!
    const node: HtmlText = {
      kind: 'text',
      data: decode ? decodeEntities(data) : data,
      parentElement: parent,
    }
    parent.append(node)
  }

  while (at < length) {
    const lt = text.indexOf('<', at)
    if (lt < 0) {
      appendText(text.slice(at))
      break
    }
    if (lt > at) appendText(text.slice(at, lt))

    if (text.startsWith('<!--', lt)) {
      const end = text.indexOf('-->', lt + 4)
      at = end < 0 ? length : end + 3
    } else if (text.startsWith('<!', lt)) {
      const end = text.indexOf('>', lt + 2)
      at = end < 0 ? length : end + 1
    } else if (text.startsWith('<?', lt)) {
      const end = text.indexOf('>', lt + 2)
      at = end < 0 ? length : end + 1
    } else if (text.startsWith('</', lt)) {
      let nameEnd = lt + 2
      while (nameEnd < length && !isSpace(text.charCodeAt(nameEnd)) && text.charCodeAt(nameEnd) !== 62) {
        nameEnd += 1
      }
      const name = text.slice(lt + 2, nameEnd).toLowerCase()
      const end = text.indexOf('>', nameEnd)
      at = end < 0 ? length : end + 1
      if (name) closeElement(stack, name)
    } else {
      const first = text.charCodeAt(lt + 1)
      if (!isNameStart(first)) {
        appendText('<', false)
        at = lt + 1
      } else {
        const parsed = parseOpenTag(text, lt, length)
        if (!parsed) {
          appendText(text.slice(lt))
          break
        }
        const { name, attributes, next } = parsed
        const closes = IMPLIED_CLOSES[name]
        if (closes) {
          while (stack.length > 1 && closes.includes(stack[stack.length - 1]!.tagName)) {
            stack.pop()
          }
        }
        const parent = stack[stack.length - 1]!
        const element = new HtmlElement(name, parent)
        for (const [attribute, value] of attributes) element.attributes.set(attribute, value)
        parent.append(element)
        at = next

        if (RAW_TEXT_ELEMENTS.has(name)) {
          stack.push(element)
          const closeAt = findRawClose(text, at, name)
          const end = closeAt < 0 ? length : closeAt
          if (end > at) appendText(text.slice(at, end), false)
          if (closeAt < 0) {
            at = length
          } else {
            const closeEnd = text.indexOf('>', closeAt)
            at = closeEnd < 0 ? length : closeEnd + 1
          }
          stack.pop()
        } else if (!VOID_ELEMENTS.has(name)) {
          stack.push(element)
        }
      }
    }

    const pause = yieldNow()
    if (pause) await pause
  }

  throwIfAborted(signal)
  return root
}

function closeElement(stack: HtmlElement[], name: string): void {
  for (let index = stack.length - 1; index > 0; index -= 1) {
    if (stack[index]!.tagName === name) {
      stack.length = index
      return
    }
  }
}

function parseOpenTag(
  text: string,
  start: number,
  limit: number,
):
  | {
      name: string
      attributes: Map<string, string>
      next: number
    }
  | null {
  let at = start + 1
  const nameStart = at
  while (at < limit) {
    const code = text.charCodeAt(at)
    if (isSpace(code) || code === 62 || code === 47) break
    at += 1
  }
  if (at === nameStart) return null
  const name = text.slice(nameStart, at).toLowerCase()
  const attributes = new Map<string, string>()

  while (at < limit) {
    while (at < limit && isSpace(text.charCodeAt(at))) at += 1
    if (at >= limit) return null
    const code = text.charCodeAt(at)
    if (code === 62) return { name, attributes, next: at + 1 }
    if (code === 47) {
      if (text.charCodeAt(at + 1) === 62) {
        return { name, attributes, next: at + 2 }
      }
      at += 1
      continue
    }

    const attributeStart = at
    while (at < limit) {
      const current = text.charCodeAt(at)
      if (isSpace(current) || current === 61 || current === 62 || current === 47) break
      at += 1
    }
    if (at === attributeStart) {
      at += 1
      continue
    }
    const attribute = text.slice(attributeStart, at).toLowerCase()
    while (at < limit && isSpace(text.charCodeAt(at))) at += 1
    let value = ''
    if (text.charCodeAt(at) === 61) {
      at += 1
      while (at < limit && isSpace(text.charCodeAt(at))) at += 1
      const quote = text.charCodeAt(at)
      if (quote === 34 || quote === 39) {
        const valueStart = at + 1
        const valueEnd = text.indexOf(String.fromCharCode(quote), valueStart)
        if (valueEnd < 0 || valueEnd > limit) return null
        value = decodeEntities(text.slice(valueStart, valueEnd))
        at = valueEnd + 1
      } else {
        const valueStart = at
        while (at < limit) {
          const current = text.charCodeAt(at)
          if (isSpace(current) || current === 62) break
          at += 1
        }
        value = decodeEntities(text.slice(valueStart, at))
      }
    }
    if (!attributes.has(attribute)) attributes.set(attribute, value)
  }
  return null
}

function findRawClose(text: string, from: number, name: string): number {
  let search = from
  while (search < text.length) {
    const lt = text.indexOf('<', search)
    if (lt < 0) return -1
    if (text.charCodeAt(lt + 1) === 47) {
      let matched = true
      for (let index = 0; index < name.length; index += 1) {
        if ((text.charCodeAt(lt + 2 + index) | 32) !== name.charCodeAt(index)) {
          matched = false
          break
        }
      }
      if (matched) {
        const after = text.charCodeAt(lt + 2 + name.length)
        if (isSpace(after) || after === 62) return lt
      }
    }
    search = lt + 1
  }
  return -1
}

function isNameStart(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122)
}

function isSpace(code: number): boolean {
  return code === 9 || code === 10 || code === 12 || code === 13 || code === 32
}

const ENTITY_PATTERN = /&(#(?:x[0-9a-fA-F]+|[0-9]+)|[A-Za-z][A-Za-z0-9]+);/g

export function decodeEntities(raw: string): string {
  if (!raw.includes('&')) return raw
  return raw.replace(ENTITY_PATTERN, (match, body: string) => {
    if (body.startsWith('#')) {
      const hex = body[1] === 'x' || body[1] === 'X'
      const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10)
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return '\uFFFD'
      try {
        return String.fromCodePoint(code)
      } catch {
        return '\uFFFD'
      }
    }
    return NAMED_ENTITIES[body] ?? match
  })
}

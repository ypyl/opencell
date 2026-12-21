import type { ConditionalCellReference, ConditionalRule } from '../model/conditional'
import type { BorderSide, ResolvedStyle } from '../model/style'
import { cellKey, type Cell, type MergeRange, type Sheet } from '../model/types'
import { readIndexedPalette, resolveColor, type ThemeScheme } from './theme'
import { readBorderLine, readBorderSides } from './styles'

/**
 * A rule as the file states it. A colour scale's stops are still placeholders here:
 * turning "the smallest value" into a number needs the cells, so that happens in a
 * second pass in the reader.
 */
export type RawStop = {
  kind: 'min' | 'max' | 'percentile' | 'percent' | 'num' | 'formula'
  value: number
  formula?: string
  color: string
}

export type StyleFragment = ConditionalRule['style'] & {
  vertical?: BorderSide
  horizontal?: BorderSide
}

export type RawRule = {
  ranges: MergeRange[]
  style: StyleFragment
  test:
    | {
        kind: 'compare'
        operator: string
        value: number | string
        second?: number
        reference?: ConditionalCellReference
        referenceValues?: Map<string, number | string>
      }
    | { kind: 'text'; mode: 'contains' | 'beginsWith' | 'endsWith'; text: string }
    | { kind: 'scale'; stops: RawStop[] }
}

export function readConditional(
  document: Document,
  styles: Document | null,
  theme: ThemeScheme,
): RawRule[] {
  const rules: RawRule[] = []
  const fragments = readFragments(styles, theme)
  const indexed = styles ? readIndexedPalette(styles) : null

  for (const block of elements(document, 'conditionalFormatting')) {
    const address =
      block.getAttribute('sqref') ?? [...block.children].find((child) => child.localName === 'sqref')?.textContent ?? null
    const ranges = parseRanges(address)
    if (ranges.length === 0) continue

    for (const node of [...block.children].filter((child) => child.localName === 'cfRule')) {
      const inline = [...node.children].find((child) => child.localName === 'dxf')
      const style = inline
        ? readDxf(inline, theme, indexed)
        : (fragments.get(Number(node.getAttribute('dxfId') ?? -1)) ?? {})
      const test = readTest(node, theme)
      if (test) rules.push({ ranges, style, test })
    }
  }

  return rules
}

/** Replace a scale's placeholders with the values the sheet actually holds. */
export function resolveScales(rules: RawRule[], cells: Map<string, Cell>): ConditionalRule[] {
  const resolved: ConditionalRule[] = []
  for (const rule of rules) {
    if (rule.test.kind !== 'scale') {
      resolved.push(rule as ConditionalRule)
      continue
    }

    const values: number[] = []
    for (const [key, cell] of cells) {
      if (typeof cell.value !== 'number') continue
      const [row, column] = key.split(':').map(Number)
      if (!rule.ranges.some((range) => covers(range, row, column))) continue
      values.push(cell.value)
    }
    if (values.length === 0) {
      resolved.push(rule as ConditionalRule)
      continue
    }

    const sorted = [...values].sort((left, right) => left - right)
    const low = sorted[0]!
    const high = sorted[sorted.length - 1]!
    const stops: { at: number; color: string }[] = []
    for (const stop of rule.test.stops) {
      let at: number
      if (stop.kind === 'min') at = low
      else if (stop.kind === 'max') at = high
      else if (stop.kind === 'percentile') at = percentileOf(sorted, stop.value)
      else if (stop.kind === 'percent') at = low + (high - low) * stop.value
      else if (stop.kind === 'num') at = stop.value
      else {
        const formula = evaluateFormula(stop.formula, cells)
        if (formula === null) continue
        at = formula
      }
      if (!Number.isFinite(at)) continue
      stops.push({ at, color: stop.color })
    }
    if (stops.length < 2) continue
    resolved.push({ ...rule, test: { kind: 'scale', stops } } as ConditionalRule)
  }
  return resolved
}

function percentileOf(sorted: number[], fraction: number): number {
  if (sorted.length === 1) return sorted[0]!
  const rank = Math.min(1, Math.max(0, fraction)) * (sorted.length - 1)
  const lower = Math.floor(rank)
  const upper = Math.ceil(rank)
  if (lower === upper) return sorted[lower]!
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (rank - lower)
}

/**
 * A colour-scale formula threshold is usually arithmetic over a few cell
 * values. This evaluates numbers, cell references and + - * / parentheses; an
 * unsupported expression makes that stop unavailable instead of guessing.
 *
 * shortcut: simple arithmetic and cell references only, upgrade when a colour
 * scale formula needs functions or ranges
 */
function evaluateFormula(formula: string | undefined, cells: Map<string, Cell>): number | null {
  if (!formula) return null
  const tokens: (number | string)[] = []
  let at = 0
  while (at < formula.length) {
    const character = formula[at]!
    if (/\s/.test(character)) {
      at += 1
      continue
    }
    if (/[0-9.]/.test(character)) {
      let end = at + 1
      while (end < formula.length && /[0-9.]/.test(formula[end]!)) end += 1
      const number = Number(formula.slice(at, end))
      if (!Number.isFinite(number)) return null
      tokens.push(number)
      at = end
      continue
    }
    if (/[A-Za-z$]/.test(character)) {
      const match = /^\$?[A-Za-z]{1,3}\$?[0-9]+/.exec(formula.slice(at))
      if (!match) return null
      tokens.push(match[0].toUpperCase().replace(/\$/g, ''))
      at += match[0].length
      continue
    }
    if ('+-*/()%'.includes(character)) {
      tokens.push(character)
      at += 1
      continue
    }
    return null
  }
  if (tokens.length === 0) return null

  let position = 0
  const parseExpression = (): number | null => {
    let value = parseTerm()
    if (value === null) return null
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position] as string
      position += 1
      const right = parseTerm()
      if (right === null) return null
      value = operator === '+' ? value + right : value - right
    }
    return value
  }
  const parseTerm = (): number | null => {
    let value = parseFactor()
    if (value === null) return null
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position] as string
      position += 1
      const right = parseFactor()
      if (right === null || (operator === '/' && right === 0)) return null
      value = operator === '*' ? value * right : value / right
    }
    return value
  }
  const parseFactor = (): number | null => {
    const token = tokens[position]
    let value: number | null
    if (typeof token === 'number') {
      position += 1
      value = token
    } else if (token === '+' || token === '-') {
      position += 1
      const inner = parseFactor()
      if (inner === null) return null
      value = token === '-' ? -inner : inner
    } else if (token === '(') {
      position += 1
      value = parseExpression()
      if (value === null || tokens[position] !== ')') return null
      position += 1
    } else if (typeof token === 'string' && /^[A-Z]{1,3}[0-9]+$/.test(token)) {
      position += 1
      value = cellNumber(token, cells)
    } else {
      return null
    }
    while (tokens[position] === '%') {
      value /= 100
      position += 1
    }
    return value
  }

  const result = parseExpression()
  if (result === null || position !== tokens.length || !Number.isFinite(result)) return null
  return result
}

function cellNumber(reference: string, cells: Map<string, Cell>): number {
  const match = /^([A-Z]+)([0-9]+)$/.exec(reference)
  if (!match) return 0
  let column = 0
  for (const letter of match[1]!) column = column * 26 + (letter.charCodeAt(0) - 64)
  const cell = cells.get(cellKey(Number(match[2]), column))
  if (!cell) return 0
  if (typeof cell.value === 'number') return cell.value
  if (typeof cell.value === 'boolean') return cell.value ? 1 : 0
  return 0
}

function covers(range: MergeRange, row: number, column: number): boolean {
  return row >= range.r1 && row <= range.r2 && column >= range.c1 && column <= range.c2
}

/** Apply cell-reference operands once every sheet's cells are available. */
export function resolveReferences(sheets: Sheet[]): void {
  const byName = new Map(sheets.map((sheet) => [sheet.name.toLowerCase(), sheet]))
  for (const sheet of sheets) {
    const kept: ConditionalRule[] = []
    for (const rule of sheet.conditional) {
      if (rule.test.kind === 'compare' && rule.test.reference) {
        const { sheet: name, row, column, rowAbsolute, columnAbsolute } = rule.test.reference
        const target = name === null ? sheet : byName.get(name.toLowerCase())
        if (!target) continue
        const anchor = rule.ranges[0]
        const operandAt = (atRow: number, atColumn: number): number | string => {
          const targetRow = rowAbsolute ? row : atRow + (row - (anchor?.r1 ?? atRow))
          const targetColumn = columnAbsolute
            ? column
            : atColumn + (column - (anchor?.c1 ?? atColumn))
          const cell = target.cells.get(cellKey(targetRow, targetColumn))
          if (!cell) return 0
          return typeof cell.value === 'number' ? cell.value : cell.display
        }
        const values = new Map<string, number | string>()
        for (const [key] of sheet.cells) {
          const [atRow, atColumn] = key.split(':').map(Number)
          if (!rule.ranges.some((range) => covers(range, atRow, atColumn))) continue
          values.set(key, operandAt(atRow, atColumn))
        }
        rule.test.value = operandAt(anchor?.r1 ?? 1, anchor?.c1 ?? 1)
        rule.test.referenceValues = values
        delete rule.test.reference
      }
      kept.push(rule)
    }
    sheet.conditional = kept
  }
}

function readTest(node: Element, theme: ThemeScheme): RawRule['test'] | null {
  const type = node.getAttribute('type')

  if (type === 'cellIs') {
    const operator = node.getAttribute('operator') ?? 'greaterThan'
    const values = operands(node)
    if (values.length === 0) return null
    const first = values[0]!
    const second = values[1]
    const reference = typeof first === 'object' ? first : undefined
    return {
      kind: 'compare',
      operator,
      value: typeof first === 'object' ? 0 : first,
      ...(typeof second === 'number' ? { second } : {}),
      ...(reference ? { reference } : {}),
    }
  }

  if (type === 'containsText' || type === 'beginsWith' || type === 'endsWith' || type === 'notContainsText') {
    const text = node.getAttribute('text')
    if (!text) return null
    const mode = type === 'beginsWith' ? 'beginsWith' : type === 'endsWith' ? 'endsWith' : 'contains'
    return { kind: 'text', mode, text }
  }

  if (type === 'colorScale') {
    const scale = children(node, 'colorScale')[0]
    if (!scale) return null

    const values = [...scale.children].filter((child) => child.localName === 'cfvo')
    const colors = [...scale.children].filter((child) => child.localName === 'color')
    const stops: RawStop[] = []

    values.forEach((value, index) => {
      const kind = value.getAttribute('type') ?? 'min'
      const raw = value.getAttribute('val') ?? ''
      const amount = Number(raw)
      const numeric = Number.isFinite(amount) ? amount : 0
      const element = colors[index]
      const color = resolveColor(
        {
          rgb: element?.getAttribute('rgb') ?? undefined,
          theme: element?.getAttribute('theme') ?? undefined,
          indexed: element?.getAttribute('indexed') ?? undefined,
          tint: element?.getAttribute('tint') ?? undefined,
        },
        theme,
      )
      if (!color) return
      if (kind === 'min' || kind === 'max') stops.push({ kind, value: 0, color })
      else if (kind === 'percentile' || kind === 'percent') stops.push({ kind, value: numeric / 100, color })
      else if (kind === 'num') stops.push({ kind, value: numeric, color })
      else if (kind === 'formula' && raw.trim()) {
        stops.push({ kind, value: 0, formula: raw.trim(), color })
      }
    })

    return stops.length >= 2 ? { kind: 'scale', stops } : null
  }

  return null
}

function operands(node: Element): (number | string | ConditionalCellReference)[] {
  const values: (number | string | ConditionalCellReference)[] = []
  for (const child of [...node.children].filter(
    (entry) => entry.localName === 'formula' || entry.localName === 'f',
  )) {
    const raw = child.textContent?.trim() ?? ''
    const quoted = /^"([\s\S]*)"$/.exec(raw)
    if (quoted) {
      values.push(quoted[1].replace(/""/g, '"'))
      continue
    }
    const number = Number(raw)
    if (raw !== '' && Number.isFinite(number)) {
      values.push(number)
      continue
    }
    const reference = cellReference(raw)
    if (reference) values.push(reference)
  }
  return values
}

function cellReference(raw: string): ConditionalCellReference | null {
  const match =
    /^(?:(?:'((?:[^']|'')+)'|([A-Za-z_][A-Za-z0-9_.]*))!)?(\$?)([A-Za-z]{1,3})(\$?)([0-9]+)$/.exec(
      raw,
    )
  if (!match) return null
  const sheet = match[1] ? match[1].replace(/''/g, "'") : (match[2] ?? null)
  let column = 0
  for (const letter of match[4]!.toUpperCase()) column = column * 26 + (letter.charCodeAt(0) - 64)
  const row = Number(match[6])
  if (!Number.isFinite(row) || row <= 0) return null
  return {
    sheet,
    row,
    column,
    rowAbsolute: match[5] === '$',
    columnAbsolute: match[3] === '$',
  }
}

function parseRanges(address: string | null): MergeRange[] {
  if (!address) return []

  return address
    .trim()
    .split(/\s+/)
    .map((part) => {
      const [from, to] = part.split(':')
      const start = corner(from)
      const end = corner(to ?? from)
      if (!start || !end) return null
      return {
        r1: Math.min(start.row, end.row),
        c1: Math.min(start.column, end.column),
        r2: Math.max(start.row, end.row),
        c2: Math.max(start.column, end.column),
      }
    })
    .filter((range): range is MergeRange => range !== null)
}

function corner(reference: string | undefined): { row: number; column: number } | null {
  if (!reference) return null
  const match = /^([A-Z]+)(\d+)$/.exec(reference.trim().toUpperCase())
  if (!match) return null

  let column = 0
  for (const character of match[1]) column = column * 26 + (character.charCodeAt(0) - 64)
  return { row: Number(match[2]), column }
}

/** The `dxfs` block: each entry is a style fragment a rule can point at. */
export function readFragments(styles: Document | null, theme: ThemeScheme): Map<number, StyleFragment> {
  const fragments = new Map<number, StyleFragment>()
  if (!styles) return fragments
  const indexed = readIndexedPalette(styles)

  const block = elements(styles, 'dxfs')[0]
  if (!block) return fragments

  ;[...block.children].forEach((dxf, index) => {
    fragments.set(index, readDxf(dxf, theme, indexed))
  })

  return fragments
}

function readDxf(
  dxf: Element,
  theme: ThemeScheme,
  indexed: ReturnType<typeof readIndexedPalette> | null,
): StyleFragment {
  const style: StyleFragment = {}

  const font = [...dxf.children].find((child) => child.localName === 'font')
  if (font) {
    if ([...font.children].some((child) => child.localName === 'b')) style.bold = true
    if ([...font.children].some((child) => child.localName === 'i')) style.italic = true
    const color = [...font.children].find((child) => child.localName === 'color')
    const resolved = resolveColor(spec(color), theme, indexed)
    if (resolved) style.color = resolved
  }

  const fill = [...dxf.children].find((child) => child.localName === 'fill')
  const pattern = fill
    ? [...fill.getElementsByTagName('*')].find((child) => child.localName === 'patternFill')
    : undefined
  const foreground = pattern
    ? [...pattern.children].find((child) => child.localName === 'fgColor')
    : undefined
  const background = pattern
    ? [...pattern.children].find((child) => child.localName === 'bgColor')
    : undefined
  const fillColor =
    resolveColor(spec(foreground), theme, indexed) ??
    resolveColor(spec(background), theme, indexed)
  if (fillColor) style.fill = fillColor

  const borderNode = [...dxf.children].find((child) => child.localName === 'border')
  if (borderNode) {
    const sides = readBorderSides(borderNode, theme, indexed)
    const border: ResolvedStyle['border'] = {}
    if (sides.left) border.left = sides.left
    if (sides.right) border.right = sides.right
    if (sides.top) border.top = sides.top
    if (sides.bottom) border.bottom = sides.bottom
    if (Object.keys(border).length > 0) style.border = border
    const vertical = readBorderLine(borderNode, 'vertical', theme, indexed)
    if (vertical) style.vertical = vertical
    const horizontal = readBorderLine(borderNode, 'horizontal', theme, indexed)
    if (horizontal) style.horizontal = horizontal
  }

  const alignment = [...dxf.children].find((child) => child.localName === 'alignment')
  const horizontal = alignment?.getAttribute('horizontal')
  if (horizontal === 'left' || horizontal === 'center' || horizontal === 'right') {
    style.align = horizontal
  }
  const vertical = alignment?.getAttribute('vertical')
  if (vertical === 'top') style.valign = 'top'
  else if (vertical === 'center') style.valign = 'middle'
  else if (vertical === 'bottom') style.valign = 'bottom'

  return style
}

function spec(node: Element | undefined) {
  if (!node) return undefined
  return {
    rgb: node.getAttribute('rgb') ?? undefined,
    theme: node.getAttribute('theme') ?? undefined,
    indexed: node.getAttribute('indexed') ?? undefined,
    tint: node.getAttribute('tint') ?? undefined,
  }
}

function elements(node: Document | Element, name: string): Element[] {
  return [...node.getElementsByTagName('*')].filter((element) => element.localName === name)
}

function children(node: Element, name: string): Element[] {
  return [...node.children].filter((element) => element.localName === name)
}

export { cellKey }

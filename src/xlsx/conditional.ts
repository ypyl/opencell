import {
  cellValueKey,
  type ConditionalCellReference,
  type ConditionalRule,
} from '../model/conditional'
import {
  evaluateFormulaNumber,
  parseFormula,
  parseThresholdFormula,
  type FormulaExpression,
} from '../model/conditional-formula'
import { iconSetSize, type IconChoice } from '../model/conditional-icon'
import {
  isTimePeriod,
  resolveTimePeriod,
  type TimePeriod,
} from '../model/conditional-time'
import type { BorderSide, ResolvedStyle } from '../model/style'
import { cellKey, type Cell, type MergeRange, type Sheet } from '../model/types'
import { readIndexedPalette, resolveColor, type ThemeScheme } from './theme'
import { readBorderLine, readBorderSides, readGradientFill, readPatternFill, readUnderlineStyle } from './styles'

/**
 * A rule as the file states it. A colour scale's stops are still placeholders here:
 * turning "the smallest value" into a number needs the cells, so that happens in a
 * second pass in the reader.
 */
export type RawStop = {
  kind: 'min' | 'max' | 'autoMin' | 'autoMax' | 'percentile' | 'percent' | 'num' | 'formula'
  value: number
  formula?: string
  /** How a formula result is interpreted; absent means a direct numeric value. */
  formulaKind?: 'percent' | 'percentile'
  color: string
}

export type RawCfvo = Omit<RawStop, 'color'>

export type StyleFragment = ConditionalRule['style'] & {
  vertical?: BorderSide
  horizontal?: BorderSide
}

export type RawRule = {
  ranges: MergeRange[]
  style: StyleFragment
  priority?: number
  stopIfTrue?: boolean
  active?: FormulaExpression
  test:
    | {
        kind: 'compare'
        operator: string
        value: number | string
        second?: number
        reference?: ConditionalCellReference
        referenceValues?: Map<string, number | string>
      }
    | { kind: 'text'; mode: 'contains' | 'notContains' | 'beginsWith' | 'endsWith'; text: string }
    | { kind: 'scale'; stops: RawStop[] }
    | { kind: 'rank'; mode: 'top' | 'bottom'; count: number; percent: boolean }
    | { kind: 'average'; mode: 'above' | 'below' | 'equalAbove' | 'equalBelow'; stdDev: number }
    | { kind: 'duplicate'; unique: boolean }
    | { kind: 'blank'; errors: boolean; negate: boolean }
    | {
        kind: 'dataBar'
        stops: RawCfvo[]
        color: string
        showValue: boolean
        minLength: number
        maxLength: number
        gradient?: boolean
        direction?: 'leftToRight' | 'rightToLeft'
        axisPosition?: 'midpoint' | 'none'
        borderColor?: string
        negativeColor?: string
        negativeBorderColor?: string
        axisColor?: string
      }
    | {
        kind: 'iconSet'
        iconSet: string
        stops: RawCfvo[]
        showValue: boolean
        reverse: boolean
        icons?: IconChoice[]
      }
    | { kind: 'formula'; expression: FormulaExpression }
    | { kind: 'timePeriod'; period: TimePeriod }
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
      if (!test) continue
      const rawPriority = node.getAttribute('priority')
      const priority = rawPriority === null ? Number.NaN : Number(rawPriority)
      rules.push({
        ranges,
        style,
        test,
        ...(Number.isFinite(priority) && priority > 0 ? { priority: Math.trunc(priority) } : {}),
        stopIfTrue: isOn(node.getAttribute('stopIfTrue')),
      })
    }
  }

  return rules.sort(
    (left, right) =>
      (left.priority ?? Number.MAX_SAFE_INTEGER) - (right.priority ?? Number.MAX_SAFE_INTEGER),
  )
}

/** Replace placeholders with the values and statistics the sheet actually holds. */
export function resolveScales(
  rules: RawRule[],
  cells: Map<string, Cell>,
  date1904 = false,
): ConditionalRule[] {
  const resolved: ConditionalRule[] = []
  const now = new Date()
  for (const rule of rules) {
    const test = rule.test
    if (test.kind === 'timePeriod') {
      const range = resolveTimePeriod(test.period, date1904, now)
      if (!range) continue
      resolved.push({
        ...rule,
        test: { kind: 'timePeriod', period: test.period, ...range },
      } as ConditionalRule)
      continue
    }

    if (test.kind === 'scale') {
      const values = entriesInRanges(cells, rule.ranges)
        .map((entry) => entry.cell.value)
        .filter((value): value is number => typeof value === 'number')
      if (values.length === 0) continue

      const sorted = [...values].sort((left, right) => left - right)
      const stops: { at: number; color: string }[] = []
      for (const stop of test.stops) {
        const at = stopValue(stop, sorted, cells)
        if (at === null) continue
        stops.push({ at, color: stop.color })
      }
      if (stops.length < 2) continue
      resolved.push({ ...rule, test: { kind: 'scale', stops } } as ConditionalRule)
      continue
    }

    if (test.kind === 'dataBar') {
      const values = entriesInRanges(cells, rule.ranges)
        .map((entry) => entry.cell.value)
        .filter((value): value is number => typeof value === 'number')
      if (values.length === 0) continue
      const sorted = [...values].sort((left, right) => left - right)
      const low = test.stops[0] ? stopValue(test.stops[0], sorted, cells) : null
      const high = test.stops[1] ? stopValue(test.stops[1], sorted, cells) : null
      if (low === null || high === null) continue
      resolved.push({
        ...rule,
        test: {
          kind: 'dataBar',
          low: Math.min(low, high),
          high: Math.max(low, high),
          color: test.color,
          showValue: test.showValue,
          minLength: test.minLength,
          maxLength: test.maxLength,
          ...(test.gradient ? { gradient: true } : {}),
          ...(test.direction ? { direction: test.direction } : {}),
          ...(test.axisPosition ? { axisPosition: test.axisPosition } : {}),
          ...(test.borderColor ? { borderColor: test.borderColor } : {}),
          ...(test.negativeColor ? { negativeColor: test.negativeColor } : {}),
          ...(test.negativeBorderColor
            ? { negativeBorderColor: test.negativeBorderColor }
            : {}),
          ...(test.axisColor ? { axisColor: test.axisColor } : {}),
        },
      } as ConditionalRule)
      continue
    }

    if (test.kind === 'iconSet') {
      if (test.stops.length < 2) continue
      const values = entriesInRanges(cells, rule.ranges)
        .map((entry) => entry.cell.value)
        .filter((value): value is number => typeof value === 'number')
      if (values.length === 0) continue
      const sorted = [...values].sort((left, right) => left - right)
      const thresholds: number[] = []
      let valid = true
      for (const stop of test.stops.slice(1)) {
        const at = stopValue(stop, sorted, cells)
        if (at === null) {
          valid = false
          break
        }
        thresholds.push(at)
      }
      if (!valid || thresholds.length === 0) continue
      thresholds.sort((left, right) => left - right)
      resolved.push({
        ...rule,
        test: {
          kind: 'iconSet',
          iconSet: test.iconSet,
          thresholds,
          showValue: test.showValue,
          reverse: test.reverse,
          ...(test.icons ? { icons: test.icons } : {}),
        },
      } as ConditionalRule)
      continue
    }

    if (test.kind === 'rank') {
      const values = entriesInRanges(cells, rule.ranges)
        .map((entry) => entry.cell.value)
        .filter((value): value is number => typeof value === 'number')
      if (values.length === 0) continue
      const count = test.percent
        ? Math.max(1, Math.ceil((values.length * test.count) / 100))
        : Math.max(1, Math.floor(test.count))
      const sorted = [...values].sort((left, right) => left - right)
      if (test.mode === 'top') sorted.reverse()
      const cutoff = sorted[Math.min(sorted.length, count) - 1]!
      resolved.push({ ...rule, test: { ...test, cutoff } } as ConditionalRule)
      continue
    }

    if (test.kind === 'average') {
      const values = entriesInRanges(cells, rule.ranges)
        .map((entry) => entry.cell.value)
        .filter((value): value is number => typeof value === 'number')
      if (values.length === 0) continue
      const mean = values.reduce((total, value) => total + value, 0) / values.length
      const variance =
        values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length
      const spread = Math.sqrt(Math.max(0, variance)) * Math.max(0, test.stdDev)
      const above = test.mode === 'above' || test.mode === 'equalAbove'
      const threshold = mean + (above ? spread : -spread)
      const inclusive = test.mode === 'equalAbove' || test.mode === 'equalBelow'
      resolved.push({ ...rule, test: { ...test, threshold, inclusive } } as ConditionalRule)
      continue
    }

    if (test.kind === 'duplicate') {
      const counts = new Map<string, number>()
      for (const entry of entriesInRanges(cells, rule.ranges)) {
        if (entry.cell.value === '') continue
        const key = cellValueKey(entry.cell)
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
      const duplicates = new Set<string>()
      for (const [key, count] of counts) if (count > 1) duplicates.add(key)
      resolved.push({
        ...rule,
        test: { kind: 'duplicate', unique: test.unique, duplicates },
      } as ConditionalRule)
      continue
    }

    resolved.push(rule as ConditionalRule)
  }
  return resolved
}

function entriesInRanges(
  cells: Map<string, Cell>,
  ranges: MergeRange[],
): { cell: Cell; row: number; column: number }[] {
  const entries: { cell: Cell; row: number; column: number }[] = []
  for (const [key, cell] of cells) {
    const [row, column] = key.split(':').map(Number)
    if (row === undefined || column === undefined) continue
    if (!ranges.some((range) => covers(range, row, column))) continue
    entries.push({ cell, row, column })
  }
  return entries
}

function stopValue(
  stop: RawCfvo,
  sorted: number[],
  cells: Map<string, Cell>,
): number | null {
  const low = sorted[0]!
  const high = sorted[sorted.length - 1]!
  let at: number
  if (stop.kind === 'min') at = low
  else if (stop.kind === 'max') at = high
  else if (stop.kind === 'autoMin') at = Math.min(0, low)
  else if (stop.kind === 'autoMax') at = Math.max(0, high)
  else if (stop.kind === 'percentile') at = percentileOf(sorted, stop.value)
  else if (stop.kind === 'percent') at = low + (high - low) * stop.value
  else if (stop.kind === 'num') at = stop.value
  else {
    const expression = stop.formula ? parseThresholdFormula(stop.formula) : null
    const formula = expression
      ? evaluateFormulaNumber(expression, {
          row: 1,
          column: 1,
          anchor: { row: 1, column: 1 },
          cells,
        })
      : null
    if (formula === null) return null
    if (stop.formulaKind === 'percent') at = low + (high - low) * (formula / 100)
    else if (stop.formulaKind === 'percentile') at = percentileOf(sorted, formula / 100)
    else at = formula
  }
  return Number.isFinite(at) ? at : null
}

function percentileOf(sorted: number[], fraction: number): number {
  if (sorted.length === 1) return sorted[0]!
  const rank = Math.min(1, Math.max(0, fraction)) * (sorted.length - 1)
  const lower = Math.floor(rank)
  const upper = Math.ceil(rank)
  if (lower === upper) return sorted[lower]!
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (rank - lower)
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
    const mode =
      type === 'beginsWith'
        ? 'beginsWith'
        : type === 'endsWith'
          ? 'endsWith'
          : type === 'notContainsText'
            ? 'notContains'
            : 'contains'
    return { kind: 'text', mode, text }
  }

  if (type === 'top10') {
    const rank = Number(node.getAttribute('rank') ?? 10)
    if (!Number.isFinite(rank) || rank <= 0) return null
    return {
      kind: 'rank',
      mode: isOn(node.getAttribute('bottom')) ? 'bottom' : 'top',
      count: Math.floor(rank),
      percent: isOn(node.getAttribute('percent')),
    }
  }

  if (type === 'aboveAverage') {
    const above = node.getAttribute('aboveAverage') !== '0' && node.getAttribute('aboveAverage') !== 'false'
    const equal = isOn(node.getAttribute('equalAverage'))
    const raw = Number(node.getAttribute('stdDev') ?? 0)
    const stdDev = Number.isFinite(raw) && raw > 0 ? raw : 0
    const mode = above ? (equal ? 'equalAbove' : 'above') : equal ? 'equalBelow' : 'below'
    return { kind: 'average', mode, stdDev }
  }

  if (type === 'duplicateValues') return { kind: 'duplicate', unique: false }
  if (type === 'uniqueValues') return { kind: 'duplicate', unique: true }

  if (
    type === 'containsBlanks' ||
    type === 'notContainsBlanks' ||
    type === 'containsErrors' ||
    type === 'notContainsErrors'
  ) {
    return {
      kind: 'blank',
      errors: type === 'containsErrors' || type === 'notContainsErrors',
      negate: type === 'notContainsBlanks' || type === 'notContainsErrors',
    }
  }

  if (type === 'expression') {
    const formula = children(node, 'formula')[0] ?? children(node, 'f')[0]
    const raw = formula?.textContent?.trim() ?? ''
    const expression = parseFormula(raw)
    return expression ? { kind: 'formula', expression } : null
  }

  if (type === 'timePeriod') {
    const period = node.getAttribute('timePeriod')
    return isTimePeriod(period) ? { kind: 'timePeriod', period } : null
  }

  if (type === 'iconSet') {
    const set = children(node, 'iconSet')[0]
    if (!set) return null
    const stops: RawCfvo[] = []
    for (const value of children(set, 'cfvo')) {
      const stop = readCfvo(value)
      if (!stop) return null
      stops.push(stop)
    }
    if (stops.length < 2) return null
    let icons: IconChoice[] | undefined
    if (isOn(set.getAttribute('custom'))) {
      const iconNodes = [...set.children].filter(
        (child) => child.localName === 'cfIcon' || child.localName === 'icon',
      )
      if (iconNodes.length !== stops.length) return null
      icons = []
      for (const iconNode of iconNodes) {
        const iconSet = iconNode.getAttribute('iconSet')
        const rawIndex = iconNode.getAttribute('iconId') ?? iconNode.getAttribute('iconIndex')
        const index = rawIndex === null ? Number.NaN : Number(rawIndex)
        if (!iconSet || !Number.isInteger(index) || index < 0) return null
        if (iconSet === 'NoIcons') {
          if (index !== 0) return null
        } else {
          const size = iconSetSize(iconSet)
          if (size === null || index >= size) return null
        }
        icons.push({ iconSet, index })
      }
    }
    return {
      kind: 'iconSet',
      iconSet: set.getAttribute('iconSet') ?? '3TrafficLights1',
      stops,
      showValue: set.getAttribute('showValue') !== '0' && set.getAttribute('showValue') !== 'false',
      reverse: isOn(set.getAttribute('reverse')),
      ...(icons ? { icons } : {}),
    }
  }

  if (type === 'dataBar') {
    const bar = children(node, 'dataBar')[0]
    if (!bar) return null
    const values = children(bar, 'cfvo')
    if (values.length < 2) return null
    const first = readCfvo(values[0]!)
    const second = readCfvo(values[1]!)
    if (!first || !second) return null
    const color = resolveColor(spec(children(bar, 'color')[0]), theme)
    if (!color) return null
    const showValue = bar.getAttribute('showValue') !== '0' && bar.getAttribute('showValue') !== 'false'
    const minLength = percentLength(bar.getAttribute('minLength'), 10)
    const maxLength = Math.max(minLength, percentLength(bar.getAttribute('maxLength'), 90))
    return {
      kind: 'dataBar',
      stops: [first, second],
      color,
      showValue,
      minLength,
      maxLength,
    }
  }

  if (type === 'colorScale') {
    const scale = children(node, 'colorScale')[0]
    if (!scale) return null

    const values = [...scale.children].filter((child) => child.localName === 'cfvo')
    const colors = [...scale.children].filter((child) => child.localName === 'color')
    const stops: RawStop[] = []

    values.forEach((value, index) => {
      const stop = readCfvo(value)
      if (!stop) return
      const color = resolveColor(spec(colors[index]), theme)
      if (!color) return
      stops.push({ ...stop, color })
    })

    return stops.length >= 2 ? { kind: 'scale', stops } : null
  }

  return null
}

function readCfvo(node: Element): RawCfvo | null {
  const kind = node.getAttribute('type') ?? 'min'
  const val = node.getAttribute('val')
  const raw =
    val !== null && val !== ''
      ? val
      : (children(node, 'f')[0]?.textContent?.trim() ?? '')
  const amount = Number(raw)
  const numeric = Number.isFinite(amount) ? amount : 0
  if (kind === 'min' || kind === 'max' || kind === 'autoMin' || kind === 'autoMax') {
    return { kind, value: 0 }
  }
  if (kind === 'percentile' || kind === 'percent') return { kind, value: numeric / 100 }
  if (kind === 'num') return { kind, value: numeric }
  if (kind === 'formula' && raw.trim()) return { kind, value: 0, formula: raw.trim() }
  return null
}

function percentLength(raw: string | null, fallback: number): number {
  if (raw === null || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isFinite(value)) return fallback
  return Math.min(100, Math.max(0, Math.round(value)))
}

function isOn(value: string | null | undefined): boolean {
  return value === '1' || value === 'true'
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
    if ([...font.children].some((child) => child.localName === 'strike')) style.strike = true
    const underline = readUnderlineStyle(font)
    if (underline) {
      style.underline = true
      style.underlineStyle = underline
    }
    const sizeNode = [...font.children].find((child) => child.localName === 'sz')
    const size = Number(sizeNode?.getAttribute('val') ?? Number.NaN)
    if (Number.isFinite(size) && size > 0) style.size = size
    const nameNode = [...font.children].find((child) => child.localName === 'name' || child.localName === 'rFont')
    const family = nameNode?.getAttribute('val')
    if (family) style.family = family
    const color = [...font.children].find((child) => child.localName === 'color')
    const resolved = resolveColor(spec(color), theme, indexed)
    if (resolved) style.color = resolved
  }

  const numFmtNode = [...dxf.children].find((child) => child.localName === 'numFmt')
  const formatCode = numFmtNode?.getAttribute('formatCode')
  if (formatCode) style.numFmt = formatCode

  const fill = [...dxf.children].find((child) => child.localName === 'fill')
  const pattern = fill
    ? [...fill.getElementsByTagName('*')].find((child) => child.localName === 'patternFill')
    : undefined
  const gradientNode = fill
    ? [...fill.getElementsByTagName('*')].find((child) => child.localName === 'gradientFill')
    : undefined
  if (gradientNode) {
    const parsedGradient = readGradientFill(gradientNode, theme, indexed)
    if (parsedGradient?.fillGradient) {
      style.fillGradient = parsedGradient.fillGradient
      style.fill = parsedGradient.fill
    }
  }
  const parsedFill = pattern ? readPatternFill(pattern, theme, indexed) : null
  if (parsedFill?.fill !== null && parsedFill?.fill !== undefined) {
    style.fill = parsedFill.fill
  }
  if (parsedFill?.fillPattern) style.fillPattern = parsedFill.fillPattern

  const borderNode = [...dxf.children].find((child) => child.localName === 'border')
  if (borderNode) {
    const sides = readBorderSides(borderNode, theme, indexed)
    const border: ResolvedStyle['border'] = {}
    if (sides.left) border.left = sides.left
    if (sides.right) border.right = sides.right
    if (sides.top) border.top = sides.top
    if (sides.bottom) border.bottom = sides.bottom
    if (sides.diagonalUp) border.diagonalUp = sides.diagonalUp
    if (sides.diagonalDown) border.diagonalDown = sides.diagonalDown
    if (Object.keys(border).length > 0) style.border = border
    const vertical = readBorderLine(borderNode, 'vertical', theme, indexed)
    if (vertical) style.vertical = vertical
    const horizontal = readBorderLine(borderNode, 'horizontal', theme, indexed)
    if (horizontal) style.horizontal = horizontal
  }

  const alignment = [...dxf.children].find((child) => child.localName === 'alignment')
  const horizontal = alignment?.getAttribute('horizontal')
  if (horizontal === 'left' || horizontal === 'center' || horizontal === 'right' || horizontal === 'justify' || horizontal === 'distributed' || horizontal === 'fill' || horizontal === 'centerContinuous') {
    style.align = horizontal
  }
  const vertical = alignment?.getAttribute('vertical')
  if (vertical === 'top') style.valign = 'top'
  else if (vertical === 'center') style.valign = 'middle'
  else if (vertical === 'bottom') style.valign = 'bottom'
  else if (vertical === 'justify' || vertical === 'distributed') style.valign = vertical
  const indent = Number(alignment?.getAttribute('indent') ?? 0)
  if (Number.isFinite(indent) && indent > 0) style.indent = Math.floor(indent)
  if (alignment?.getAttribute('shrinkToFit') === '1' || alignment?.getAttribute('shrinkToFit') === 'true') style.shrink = true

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

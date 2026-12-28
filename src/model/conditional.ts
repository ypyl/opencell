import { cellKey, type Cell, type MergeRange } from './types'
import type { ResolvedStyle } from './style'
import { iconAppearance, iconSetSize, type IconChoice } from './conditional-icon'
import { testFormula, type FormulaExpression } from './conditional-formula'
import type { TimePeriod } from './conditional-time'

/**
 * A rule the grid can evaluate. The test is a description rather than a function, so
 * a reader can build it without knowing the grid and a test can read it back.
 */
export type ConditionalCellReference = {
  /** Null means the rule's own sheet. */
  sheet: string | null
  row: number
  column: number
  rowAbsolute?: boolean
  columnAbsolute?: boolean
}

export type ConditionalBar = {
  /** Bar width as a percentage of the cell width. */
  width: number
  color: string
  showValue: boolean
  /** Bar start as a percentage of the cell width when it does not start at the left edge. */
  left?: number
  /** Border colour the rule names for this cell's bar. */
  borderColor?: string
  /** Side the gradient starts from when the bar uses a gradient fill. */
  gradient?: 'left' | 'right'
  /** Axis line the rule places in the cell. */
  axis?: { left: number; color: string }
}

export type ConditionalIcon = {
  iconSet: string
  band: number
  glyph: string
  color: string
  showValue: boolean
}

export type ConditionalStyle = ConditionalRule['style'] & {
  bar?: ConditionalBar
  icon?: ConditionalIcon
}

export type ConditionalRule = {
  ranges: MergeRange[]
  /** What a match adds to the cell's own appearance. */
  style: Partial<ResolvedStyle>
  /** Lower numbers run first; a writer may omit it for a hand-built rule. */
  priority?: number
  /** Stop lower-priority rules for a cell once this rule matches. */
  stopIfTrue?: boolean
  /** When present, the rule applies only where this formula evaluates to true. */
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
    | { kind: 'scale'; stops: { at: number; color: string }[] }
    | {
        kind: 'rank'
        mode: 'top' | 'bottom'
        count: number
        percent: boolean
        cutoff: number
      }
    | {
        kind: 'average'
        mode: 'above' | 'below' | 'equalAbove' | 'equalBelow'
        stdDev: number
        threshold: number
        inclusive: boolean
      }
    | { kind: 'duplicate'; unique: boolean; duplicates: Set<string> }
    | { kind: 'blank'; errors: boolean; negate: boolean }
    | {
        kind: 'dataBar'
        low: number
        high: number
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
        thresholds: number[]
        showValue: boolean
        reverse: boolean
        icons?: IconChoice[]
      }
    | { kind: 'formula'; expression: FormulaExpression }
    | { kind: 'timePeriod'; period: TimePeriod; from: number; to: number }
}

/** A comparable key for duplicate and unique-value rules. */
export function cellValueKey(cell: Cell): string {
  return `${cell.type}:${String(cell.value)}`
}

/** What the matching rules add to one cell, or null when nothing matches. */
export function conditionalStyle(
  cell: Cell | undefined,
  rules: ConditionalRule[],
  row: number,
  column: number,
  cells: Map<string, Cell> = new Map(),
): ConditionalStyle | null {
  let merged: ConditionalStyle | null = null

  for (const rule of rules) {
    if (!covers(rule.ranges, row, column)) continue
    if (rule.active) {
      const anchor = rule.ranges[0]
      if (
        !anchor ||
        !testFormula(rule.active, {
          row,
          column,
          anchor: { row: anchor.r1, column: anchor.c1 },
          cells,
        })
      ) {
        continue
      }
    }

    if (rule.test.kind === 'scale') {
      const fill = scaleColor(rule.test, cell)
      if (fill) {
        merged = { fill, ...(merged ?? {}) }
        if (rule.stopIfTrue) break
      }
      continue
    }

    if (rule.test.kind === 'dataBar') {
      const bar = dataBarAppearance(rule.test, cell)
      if (bar) {
        merged = { bar, ...(merged ?? {}) }
        if (rule.stopIfTrue) break
      }
      continue
    }

    if (rule.test.kind === 'iconSet') {
      const icon = iconSetAppearance(rule.test, cell)
      if (icon) {
        merged = { icon, ...(merged ?? {}) }
        if (rule.stopIfTrue) break
      }
      continue
    }

    if (rule.test.kind === 'formula') {
      const anchor = rule.ranges[0]
      if (
        anchor &&
        testFormula(rule.test.expression, {
          row,
          column,
          anchor: { row: anchor.r1, column: anchor.c1 },
          cells,
        })
      ) {
        merged = mergeRuleStyle(rule.style, merged)
        if (rule.stopIfTrue) break
      }
      continue
    }

    if (!matches(rule.test, cell, row, column)) continue
    merged = mergeRuleStyle(rule.style, merged)
    if (rule.stopIfTrue) break
  }

  return merged
}

function mergeRuleStyle(
  base: ConditionalRule['style'],
  override: ConditionalStyle | null,
): ConditionalStyle {
  const merged: ConditionalStyle = { ...base, ...(override ?? {}) }
  if (override && (override.fill !== undefined || override.fillPattern !== undefined)) {
    if (override.fillPattern !== undefined) {
      merged.fillPattern = override.fillPattern
      if (override.fill !== undefined) merged.fill = override.fill
      else delete merged.fill
    } else {
      merged.fill = override.fill
      delete merged.fillPattern
    }
  }
  return merged
}

function dataBarAppearance(
  test: Extract<ConditionalRule['test'], { kind: 'dataBar' }>,
  cell: Cell | undefined,
): ConditionalBar | null {
  if (!cell || typeof cell.value !== 'number') return null
  const value = cell.value
  const span = test.high - test.low
  const fraction = span === 0 ? 1 : Math.min(1, Math.max(0, (value - test.low) / span))
  let width = test.minLength + fraction * (test.maxLength - test.minLength)
  let left = 0
  const axisPosition = test.axisPosition ?? 'auto'
  const extended =
    test.axisPosition !== undefined ||
    test.negativeColor !== undefined ||
    test.axisColor !== undefined ||
    test.borderColor !== undefined ||
    test.direction !== undefined
  let axis: ConditionalBar['axis'] | undefined
  let baseRight = false

  if (extended && axisPosition !== 'none') {
    const axisAt =
      axisPosition === 'midpoint'
        ? 50
        : span === 0
          ? 0
          : Math.min(100, Math.max(0, (-test.low / span) * 100))
    if (axisAt > 0 && axisAt < 100) {
      if (value >= 0) {
        const scaled = test.high > 0 ? Math.min(1, Math.max(0, value / test.high)) : 0
        width = test.minLength + scaled * (test.maxLength - test.minLength)
        left = axisAt
        width = Math.min(width, 100 - axisAt)
      } else {
        const scaled = test.low < 0 ? Math.min(1, Math.max(0, value / test.low)) : 0
        width = test.minLength + scaled * (test.maxLength - test.minLength)
        width = Math.min(width, axisAt)
        left = axisAt - width
        baseRight = true
      }
      axis = {
        left: test.direction === 'rightToLeft' ? 100 - axisAt : axisAt,
        color: test.axisColor ?? 'rgb(128, 128, 128)',
      }
    } else if (axisAt >= 100) {
      const scaled = test.low < 0 ? Math.min(1, Math.max(0, value / test.low)) : 0
      width = test.minLength + scaled * (test.maxLength - test.minLength)
      left = 100 - width
      baseRight = true
    }
  }

  if (test.direction === 'rightToLeft') {
    left = 100 - left - width
    baseRight = !baseRight
  }
  const bar: ConditionalBar = {
    width,
    color: value < 0 && test.negativeColor ? test.negativeColor : test.color,
    showValue: test.showValue,
  }
  if (left !== 0) bar.left = left
  const borderColor =
    value < 0 ? (test.negativeBorderColor ?? test.borderColor) : test.borderColor
  if (borderColor) bar.borderColor = borderColor
  if (test.gradient) bar.gradient = baseRight ? 'right' : 'left'
  if (axis) bar.axis = axis
  return bar
}

function covers(ranges: MergeRange[], row: number, column: number): boolean {
  return ranges.some(
    (range) => row >= range.r1 && row <= range.r2 && column >= range.c1 && column <= range.c2,
  )
}

function iconSetAppearance(
  test: Extract<ConditionalRule['test'], { kind: 'iconSet' }>,
  cell: Cell | undefined,
): ConditionalIcon | null {
  if (!cell || typeof cell.value !== 'number') return null
  let band = 0
  while (band < test.thresholds.length && cell.value >= test.thresholds[band]!) band += 1
  const count = test.thresholds.length + 1
  const index = test.reverse ? count - 1 - band : band
  const choice = test.icons?.[index]
  if (test.icons && !choice) return null
  if (choice?.iconSet === 'NoIcons') {
    return {
      iconSet: 'NoIcons',
      band: index,
      glyph: '',
      color: 'transparent',
      showValue: test.showValue,
    }
  }
  let appearance
  if (choice) {
    const size = iconSetSize(choice.iconSet)
    if (size === null || choice.index < 0 || choice.index >= size) return null
    appearance = iconAppearance(choice.iconSet, choice.index, size)
  } else {
    appearance = iconAppearance(test.iconSet, index, count)
  }
  return {
    iconSet: choice?.iconSet ?? test.iconSet,
    band: index,
    glyph: appearance.glyph,
    color: appearance.color,
    showValue: test.showValue,
  }
}

function matches(
  test: ConditionalRule['test'],
  cell: Cell | undefined,
  row: number,
  column: number,
): boolean {
  if (test.kind === 'blank') {
    const blank = !cell || cell.value === ''
    const errors = cell?.type === 'error'
    const hit = test.errors ? errors : blank
    return test.negate ? !hit : hit
  }
  if (!cell) return false

  if (test.kind === 'timePeriod') {
    return typeof cell.value === 'number' && cell.value >= test.from && cell.value < test.to
  }

  if (test.kind === 'compare') {
    const expected = test.referenceValues?.get(cellKey(row, column)) ?? test.value
    if (typeof expected === 'string') {
      const actual = String(cell.display).toLowerCase()
      const expectedText = expected.toLowerCase()
      if (test.operator === 'equal') return actual === expectedText
      if (test.operator === 'notEqual') return actual !== expectedText
      return false
    }
    if (typeof cell.value !== 'number') return false
    const value = cell.value
    switch (test.operator) {
      case 'greaterThan':
        return value > expected
      case 'greaterThanOrEqual':
        return value >= expected
      case 'lessThan':
        return value < expected
      case 'lessThanOrEqual':
        return value <= expected
      case 'equal':
        return value === expected
      case 'notEqual':
        return value !== expected
      case 'between':
        return value >= expected && value <= (test.second ?? expected)
      case 'notBetween':
        return value < expected || value > (test.second ?? expected)
      default:
        return false
    }
  }

  if (test.kind === 'text') {
    const text = String(cell.display).toLowerCase()
    const needle = test.text.toLowerCase()
    if (test.mode === 'contains') return text.includes(needle)
    if (test.mode === 'notContains') return !text.includes(needle)
    if (test.mode === 'beginsWith') return text.startsWith(needle)
    return text.endsWith(needle)
  }

  if (test.kind === 'rank') {
    if (typeof cell.value !== 'number') return false
    return test.mode === 'top' ? cell.value >= test.cutoff : cell.value <= test.cutoff
  }

  if (test.kind === 'average') {
    if (typeof cell.value !== 'number') return false
    if (test.inclusive) {
      return test.mode === 'above' || test.mode === 'equalAbove'
        ? cell.value >= test.threshold
        : cell.value <= test.threshold
    }
    return test.mode === 'above' || test.mode === 'equalAbove'
      ? cell.value > test.threshold
      : cell.value < test.threshold
  }

  if (test.kind === 'duplicate') {
    if (cell.value === '') return false
    const duplicate = test.duplicates.has(cellValueKey(cell))
    return test.unique ? !duplicate : duplicate
  }

  return false
}

/** The fill a colour scale gives a value, or null when the scale cannot shade it. */
export function scaleColor(test: Extract<ConditionalRule['test'], { kind: 'scale' }>, cell: Cell | undefined): string | null {
  if (!cell || typeof cell.value !== 'number') return null
  const stops = [...test.stops].sort((a, b) => a.at - b.at)
  if (stops.length < 2) return null
  if (stops[0].at === stops[stops.length - 1].at) return null

  const value = cell.value
  for (let index = 0; index < stops.length - 1; index += 1) {
    const low = stops[index]
    const high = stops[index + 1]
    if (value >= low.at && value <= high.at) {
      const span = high.at - low.at
      const at = span === 0 ? 0 : (value - low.at) / span
      return mix(low.color, high.color, at)
    }
  }

  return value < stops[0].at ? stops[0].color : stops[stops.length - 1].color
}

function mix(from: string, to: string, at: number): string {
  const a = channels(from)
  const b = channels(to)
  if (!a || !b) return from

  const blend = (index: number) => Math.round(a[index] + (b[index] - a[index]) * at)
  return `rgb(${blend(0)}, ${blend(1)}, ${blend(2)})`
}

function channels(color: string): [number, number, number] | null {
  const match = /^rgba?\(([^)]+)\)$/.exec(color)
  if (!match) {
    const hex = /^#([0-9a-f]{6})$/i.exec(color)
    if (!hex) return null
    const value = hex[1]
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
    ]
  }

  const [red, green, blue] = match[1].split(',').map(Number)
  return [red, green, blue]
}

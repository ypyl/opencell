import { cellKey, type Cell, type MergeRange } from './types'
import type { ResolvedStyle } from './style'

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

export type ConditionalRule = {
  ranges: MergeRange[]
  /** What a match adds to the cell's own appearance. */
  style: Partial<Pick<ResolvedStyle, 'fill' | 'color' | 'bold' | 'italic' | 'align' | 'valign' | 'border'>>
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
    | { kind: 'scale'; stops: { at: number; color: string }[] }
}

/** What the matching rules add to one cell, or null when nothing matches. */
export function conditionalStyle(
  cell: Cell | undefined,
  rules: ConditionalRule[],
  row: number,
  column: number,
): ConditionalRule['style'] | null {
  let merged: ConditionalRule['style'] | null = null

  for (const rule of rules) {
    if (!covers(rule.ranges, row, column)) continue

    if (rule.test.kind === 'scale') {
      const fill = scaleColor(rule.test, cell)
      if (fill) merged = { ...(merged ?? {}), fill }
      continue
    }

    if (!matches(rule.test, cell, row, column)) continue
    merged = { ...(merged ?? {}), ...rule.style }
  }

  return merged
}

function covers(ranges: MergeRange[], row: number, column: number): boolean {
  return ranges.some(
    (range) => row >= range.r1 && row <= range.r2 && column >= range.c1 && column <= range.c2,
  )
}

function matches(
  test: ConditionalRule['test'],
  cell: Cell | undefined,
  row: number,
  column: number,
): boolean {
  if (!cell) return false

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
    if (test.mode === 'beginsWith') return text.startsWith(needle)
    return text.endsWith(needle)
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

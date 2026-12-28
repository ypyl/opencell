import type { ConditionalCellReference } from '../model/conditional'
import { iconSetSize } from '../model/conditional-icon'
import {
  BIFF_BINARY_OPERATORS,
  BIFF_FUNCTION_FIXED_ARGS,
  BIFF_FUNCTION_IDS,
  BIFF_THRESHOLD_FUNCTION_IDS,
  type FormulaExpression,
  type FormulaReference,
} from '../model/conditional-formula'
import type { TimePeriod } from '../model/conditional-time'
import { resolveBinaryPatternFill } from '../model/pattern'
import type { BorderSide, ResolvedStyle } from '../model/style'
import { clampRange, type MergeRange } from '../model/types'
import type { RawCfvo, RawRule, RawStop, StyleFragment } from '../xlsx/conditional'
import { DEFAULT_THEME, resolveColor, tintColor } from '../xlsx/theme'

const CONDITIONAL_FORMATTING = 0x01b0
const CONDITIONAL_RULE = 0x01b1
const CONDITIONAL_FORMATTING_12 = 0x0879
const CONDITIONAL_RULE_12 = 0x087a
const CONDITIONAL_FORMAT_EXT = 0x087b
const MAX_RANGES = 8192

const MAX_FORMULA = 16409

const OPERATORS: Record<number, string> = {
  1: 'between',
  2: 'notBetween',
  3: 'equal',
  4: 'notEqual',
  5: 'greaterThan',
  6: 'lessThan',
  7: 'greaterThanOrEqual',
  8: 'lessThanOrEqual',
}

const SYSTEM_COLORS: Record<number, string> = {
  64: 'rgb(0, 0, 0)',
  65: 'rgb(255, 255, 255)',
  66: 'rgb(0, 0, 0)',
  67: 'rgb(192, 192, 192)',
  68: 'rgb(128, 128, 128)',
  69: 'rgb(255, 255, 255)',
  70: 'rgb(0, 0, 0)',
  71: 'rgb(128, 128, 128)',
}

const ICON_SET_NAMES: Record<number, string> = {
  0: '3Arrows',
  1: '3ArrowsGray',
  2: '3Flags',
  3: '3TrafficLights1',
  4: '3TrafficLights2',
  5: '3Signs',
  6: '3Symbols',
  7: '3Symbols2',
  8: '4Arrows',
  9: '4ArrowsGray',
  10: '4RedToBlack',
  11: '4Rating',
  12: '4TrafficLights',
  13: '5Arrows',
  14: '5ArrowsGray',
  15: '5Rating',
  16: '5Quarters',
  17: '3Stars',
  18: '3Triangles',
  19: '5Boxes',
}

const TEMPLATE_FOR_TYPE: Record<number, number> = {
  1: 0x0000,
  2: 0x0001,
  3: 0x0002,
  4: 0x0003,
  5: 0x0005,
  6: 0x0004,
}

const TIME_PERIOD_TEMPLATES: Record<number, TimePeriod> = {
  0x0f: 'today',
  0x10: 'tomorrow',
  0x11: 'yesterday',
  0x12: 'last7Days',
  0x13: 'lastMonth',
  0x14: 'nextMonth',
  0x15: 'thisWeek',
  0x16: 'nextWeek',
  0x17: 'lastWeek',
  0x18: 'thisMonth',
}

const ATTRIBUTE_NOOPS = new Set([0x01, 0x02, 0x08, 0x20, 0x21, 0x40, 0x41, 0x80])

type Anchor = { row: number; column: number }

type ClassicEntry = {
  rule: RawRule | null
  ranges: MergeRange[]
  style: StyleFragment
  ct: number
  cp: number
  formula1: Uint8Array
  formula2: Uint8Array
  anchor: Anchor
  extended: boolean
}

type ClassicGroup = {
  nid: number
  ranges: MergeRange[]
  rules: (ClassicEntry | null)[]
}

/**
 * Reads the old-style BIFF8 conditional formatting records of one legacy sheet
 * and the x14-style extended rules stored beside them. Each range header is
 * followed by the rules it declares; rules that cannot be parsed are ignored.
 */
export class XlsConditional {
  private readonly pending: RawRule[] = []
  private readonly groups: ClassicGroup[] = []
  private readonly dropped = new Set<RawRule>()
  private currentGroup: ClassicGroup | null = null
  private remaining = 0
  private extendedRanges: MergeRange[] | null = null
  private extendedRemaining = 0

  constructor(private readonly palette: string[]) {}

  handle(id: number, data: Uint8Array): void {
    if (id === CONDITIONAL_FORMATTING_12) {
      this.extendedRanges = null
      this.extendedRemaining = 0
      try {
        if (data.length >= 26) {
          const ranges = readSqref(data, 26, u16(data, 24))
          if (ranges.length > 0) {
            this.extendedRanges = ranges
            this.extendedRemaining = data.length >= 14 ? u16(data, 12) : 0
          }
        }
      } catch {
        this.extendedRanges = null
        this.extendedRemaining = 0
      }
      return
    }
    if (id === CONDITIONAL_FORMAT_EXT) {
      try {
        if (data.length >= 18 && u32(data, 12) === 1) {
          const range = readRef8(data, 4)
          this.extendedRanges = range ? [range] : null
          this.extendedRemaining = range ? 1 : 0
          return
        }
        if (data.length >= 20 && u32(data, 12) === 0) {
          const ref = readRef8(data, 4)
          if (!ref) return
          const nid = u16(data, 16)
          const icf = u16(data, 18)
          const entry = this.findClassicEntry(nid, ref, icf)
          if (!entry) return
          entry.extended = true
          const hadRule = entry.rule !== null
          let valid = false
          try {
            valid = applyClassicExtension(entry, data.subarray(18), this.palette)
          } catch {
            valid = false
          }
          if (!valid) {
            if (entry.rule) this.dropped.add(entry.rule)
          } else if (!hadRule && entry.rule) {
            this.pending.push(entry.rule)
          }
          return
        }
      } catch {
        this.extendedRanges = null
        this.extendedRemaining = 0
      }
      return
    }
    if (id === CONDITIONAL_RULE_12) {
      if (!this.extendedRanges || this.extendedRemaining <= 0) return
      const ranges = this.extendedRanges
      this.extendedRemaining -= 1
      if (this.extendedRemaining <= 0) this.extendedRanges = null
      try {
        const rule = readRule12(data, ranges, this.palette)
        if (rule) this.pending.push(rule)
      } catch {
        // A malformed extended rule drops only itself.
      }
      return
    }
    if (id === CONDITIONAL_FORMATTING) {
      this.currentGroup = null
      this.remaining = 0
      try {
        const ranges = readRanges(data)
        const count = data.length >= 2 ? u16(data, 0) : 0
        if (ranges.length > 0 && count > 0) {
          this.currentGroup = {
            nid: data.length >= 4 ? u16(data, 2) >>> 1 : 0,
            ranges,
            rules: [],
          }
          this.groups.push(this.currentGroup)
          this.remaining = count
        }
      } catch {
        this.currentGroup = null
        this.remaining = 0
      }
      return
    }
    if (id !== CONDITIONAL_RULE || !this.currentGroup || this.remaining <= 0) return

    this.remaining -= 1
    const group = this.currentGroup
    let entry: ClassicEntry | null = null
    try {
      entry = readClassicRule(data, group.ranges, this.palette)
      if (entry?.rule) this.pending.push(entry.rule)
    } catch {
      // A malformed rule drops only itself.
    }
    group.rules.push(entry)
    if (this.remaining <= 0) this.currentGroup = null
  }

  private findClassicEntry(nid: number, ref: MergeRange, icf: number): ClassicEntry | null {
    for (let index = this.groups.length - 1; index >= 0; index -= 1) {
      const group = this.groups[index]!
      if (group.nid !== nid) continue
      if (!group.ranges.some((range) => sameRange(range, ref))) continue
      const entry = group.rules[icf]
      if (entry && !entry.extended) return entry
    }
    return null
  }

  rules(rows: number, columns: number): RawRule[] {
    const resolved: RawRule[] = []
    for (const rule of this.pending) {
      if (this.dropped.has(rule)) continue
      const ranges: MergeRange[] = []
      for (const range of rule.ranges) {
        const clamped = clampRange(range, rows, columns)
        if (clamped) ranges.push(clamped)
      }
      if (ranges.length === 0) continue
      resolved.push({ ...rule, ranges })
    }
    return resolved.sort(
      (left, right) =>
        (left.priority ?? Number.MAX_SAFE_INTEGER) - (right.priority ?? Number.MAX_SAFE_INTEGER),
    )
  }
}

function readRanges(data: Uint8Array): MergeRange[] {
  if (data.length < 14) return []
  return readSqref(data, 14, u16(data, 12))
}

function readSqref(data: Uint8Array, at: number, count: number): MergeRange[] {
  if (count > MAX_RANGES || at + count * 8 > data.length) return []
  const ranges: MergeRange[] = []
  for (let index = 0; index < count; index += 1) {
    const offset = at + index * 8
    ranges.push({
      r1: u16(data, offset) + 1,
      r2: u16(data, offset + 2) + 1,
      c1: u16(data, offset + 4) + 1,
      c2: u16(data, offset + 6) + 1,
    })
  }
  return ranges
}

function readRef8(data: Uint8Array, at: number): MergeRange | null {
  if (at + 8 > data.length) return null
  const r1 = u16(data, at) + 1
  const r2 = u16(data, at + 2) + 1
  const c1 = u16(data, at + 4) + 1
  const c2 = u16(data, at + 6) + 1
  return { r1, r2, c1, c2 }
}

function sameRange(left: MergeRange, right: MergeRange): boolean {
  return (
    left.r1 === right.r1 &&
    left.r2 === right.r2 &&
    left.c1 === right.c1 &&
    left.c2 === right.c2
  )
}

function readClassicRule(
  data: Uint8Array,
  ranges: MergeRange[],
  palette: string[],
): ClassicEntry | null {
  if (data.length < 12 || ranges.length === 0) return null
  const type = data[0]!
  const operatorValue = data[1]!
  const formula1Length = u16(data, 2)
  const formula2Length = u16(data, 4)
  if (formula1Length > MAX_FORMULA || formula2Length > MAX_FORMULA) return null
  const dxf = readDxfn(data.subarray(6), palette)
  if (!dxf) return null
  let at = 6 + dxf.length
  if (at + formula1Length + formula2Length > data.length) return null

  const anchor: Anchor = { row: ranges[0]!.r1 - 1, column: ranges[0]!.c1 - 1 }
  const formula1 = data.subarray(at, at + formula1Length)
  at += formula1Length
  const formula2 = data.subarray(at, at + formula2Length)

  let test: RawRule['test'] | null
  if (type === 1) {
    test = readComparison(operatorValue, formula1, formula2, anchor)
  } else if (type === 2) {
    test = readFormulaTest(formula1, anchor)
  } else {
    return null
  }
  return {
    rule: test ? { ranges, style: dxf.style, test } : null,
    ranges,
    style: dxf.style,
    ct: type,
    cp: operatorValue,
    formula1,
    formula2,
    anchor,
    extended: false,
  }
}

function readComparison(
  operatorValue: number,
  formula1: Uint8Array,
  formula2: Uint8Array,
  anchor: Anchor,
): RawRule['test'] | null {
  const operator = OPERATORS[operatorValue]
  if (!operator) return null
  const first = readOperand(formula1, anchor)
  if (first === null) return null
  const compare: Extract<RawRule['test'], { kind: 'compare' }> = {
    kind: 'compare',
    operator,
    value: typeof first === 'object' ? 0 : first,
  }
  if (typeof first === 'object') compare.reference = first
  if (formula2.length > 0) {
    const second = readOperand(formula2, anchor)
    if (typeof second !== 'number') return null
    compare.second = second
  }
  return compare
}

function readFormulaTest(formula: Uint8Array, anchor: Anchor): RawRule['test'] | null {
  const expression = readFormula(formula, anchor)
  return expression ? { kind: 'formula', expression } : null
}

function applyClassicExtension(
  entry: ClassicEntry,
  body: Uint8Array,
  palette: string[],
): boolean {
  if (body.length < 8) return false
  const cp = body[2]!
  const template = body[3]!
  const priority = u16(body, 4)
  const flags = body[6]!
  const hasDxf = body[7]!
  let at = 8
  let style: StyleFragment | null = null

  if (hasDxf !== 0) {
    if (hasDxf !== 1 || at + 4 > body.length) return false
    const dxfSize = u32(body, at)
    at += 4
    if (dxfSize > body.length - at) return false
    if (dxfSize === 0) {
      if (at + 2 > body.length) return false
      style = {}
      at += 2
    } else {
      const parsed = readDxf12(body.subarray(at, at + dxfSize), palette)
      if (!parsed) return false
      style = parsed
      at += dxfSize
    }
  }
  if (at >= body.length) return false
  const paramSize = body[at]!
  at += 1
  if (paramSize !== 16 || at + paramSize > body.length) return false
  const params = body.subarray(at, at + paramSize)

  let test: RawRule['test'] | null = null
  if (template === 0) {
    if (cp !== 0 && !OPERATORS[cp]) return false
    if (entry.ct === 1) {
      test = readComparison(OPERATORS[cp] ? cp : entry.cp, entry.formula1, entry.formula2, entry.anchor)
    } else if (entry.ct === 2) {
      test = readFormulaTest(entry.formula1, entry.anchor)
    }
  } else if (template === 1) {
    test = readFormulaTest(entry.formula1, entry.anchor)
  } else {
    test = readTemplateTest(template, params, entry.formula1)
  }
  if (!test) return false
  if ((flags & 0x01) === 0) return false

  const rule: RawRule =
    entry.rule ?? { ranges: entry.ranges, style: entry.style, test }
  entry.rule = rule
  rule.test = test
  if (style) rule.style = style
  if (priority > 0) rule.priority = priority
  else delete rule.priority
  rule.stopIfTrue = (flags & 0x02) !== 0
  return true
}

function readTemplateTest(
  template: number,
  params: Uint8Array,
  formula1: Uint8Array,
): RawRule['test'] | null {
  if (template === 5) return readFilterParams(params)
  if (template === 7) return { kind: 'duplicate', unique: true }
  if (template === 0x1b) return { kind: 'duplicate', unique: false }
  if (template === 8) {
    if (params.length < 2) return null
    const text = extractStringLiteral(formula1)
    if (!text) return null
    const code = u16(params, 0)
    if (code === 0) return { kind: 'text', mode: 'contains', text }
    if (code === 1) return { kind: 'text', mode: 'notContains', text }
    if (code === 2) return { kind: 'text', mode: 'beginsWith', text }
    if (code === 3) return { kind: 'text', mode: 'endsWith', text }
    return null
  }
  if (template === 0x09) return { kind: 'blank', errors: false, negate: false }
  if (template === 0x0a) return { kind: 'blank', errors: false, negate: true }
  if (template === 0x0b) return { kind: 'blank', errors: true, negate: false }
  if (template === 0x0c) return { kind: 'blank', errors: true, negate: true }
  const period = TIME_PERIOD_TEMPLATES[template]
  if (period) return { kind: 'timePeriod', period }
  if (template === 0x19 || template === 0x1a || template === 0x1d || template === 0x1e) {
    if (params.length < 2) return null
    const stdDev = u16(params, 0)
    if (stdDev > 2) return null
    const mode =
      template === 0x19 ? 'above' : template === 0x1a ? 'below' : template === 0x1d ? 'equalAbove' : 'equalBelow'
    return { kind: 'average', mode, stdDev }
  }
  return null
}

function readFilterParams(params: Uint8Array): RawRule['test'] | null {
  if (params.length < 3) return null
  const flags = params[0]!
  const count = u16(params, 1)
  return readRankFilter(flags, count)
}

function readCfFilter(data: Uint8Array): RawRule['test'] | null {
  if (data.length !== 6 || u16(data, 0) !== 4) return null
  if (data[2] !== 0) return null
  return readRankFilter(data[3]!, u16(data, 4))
}

function readRankFilter(flags: number, count: number): RawRule['test'] | null {
  const top = (flags & 0x01) !== 0
  const percent = (flags & 0x02) !== 0
  if (count <= 0 || (percent ? count > 100 : count > 1000)) return null
  return {
    kind: 'rank',
    mode: top ? 'top' : 'bottom',
    count,
    percent,
  }
}

function extractStringLiteral(rgce: Uint8Array): string | null {
  let at = 0
  while (at < rgce.length) {
    const canonical = canonicalToken(rgce[at]!)
    if (canonical === 0x17) {
      const primitive = readPrimitive(rgce, at, { row: 0, column: 0 })
      if (!primitive || typeof primitive.value !== 'string') return null
      return primitive.value
    }
    const length = tokenLength(rgce, at, canonical)
    if (length === null) return null
    at += length
  }
  return null
}

function tokenLength(rgce: Uint8Array, at: number, canonical: number): number | null {
  if (canonical === 0x17) {
    if (at + 3 > rgce.length) return null
    const length = rgce[at + 1]!
    const flags = rgce[at + 2]!
    if ((flags & 0x0c) !== 0) return null
    const bytes = (flags & 0x01) !== 0 ? length * 2 : length
    return at + 3 + bytes <= rgce.length ? 3 + bytes : null
  }
  if (canonical === 0x1c || canonical === 0x1d) return 2
  if (canonical === 0x1e || canonical === 0x21) return 3
  if (canonical === 0x1f) return 9
  if (canonical === 0x24 || canonical === 0x2c) return 5
  if (canonical === 0x25 || canonical === 0x2d) return 9
  if (canonical === 0x22) return 4
  if (canonical === 0x19) return 4
  if (
    canonical === 0x15 ||
    canonical === 0x12 ||
    canonical === 0x13 ||
    canonical === 0x14 ||
    BIFF_BINARY_OPERATORS[canonical]
  ) {
    return 1
  }
  return null
}

function readOperand(
  rgce: Uint8Array,
  anchor: Anchor,
): number | string | ConditionalCellReference | null {
  if (rgce.length === 0) return null
  const primitive = readPrimitive(rgce, 0, anchor)
  if (!primitive || primitive.next !== rgce.length) return null
  if (typeof primitive.value === 'boolean') return null
  return primitive.value
}

function readFormula(rgce: Uint8Array, anchor: Anchor): FormulaExpression | null {
  if (rgce.length === 0) return null
  const stack: FormulaExpression[] = []
  let at = 0
  while (at < rgce.length) {
    const token = rgce[at]!
    const canonical = canonicalToken(token)
    const operator = BIFF_BINARY_OPERATORS[canonical]
    if (operator) {
      if (stack.length < 2) return null
      const right = stack.pop()!
      const left = stack.pop()!
      stack.push({ kind: 'binary', operator, left, right })
      at += 1
      continue
    }
    if (canonical === 0x12 || canonical === 0x13 || canonical === 0x14) {
      if (stack.length < 1) return null
      const value = stack.pop()!
      const unary = canonical === 0x12 ? '+' : canonical === 0x13 ? '-' : '%'
      stack.push({ kind: 'unary', operator: unary, value })
      at += 1
      continue
    }
    if (canonical === 0x15) {
      at += 1
      continue
    }
    if (canonical === 0x19) {
      if (at + 4 > rgce.length) return null
      if (!ATTRIBUTE_NOOPS.has(rgce[at + 1]!)) return null
      at += 4
      continue
    }
    if (canonical === 0x21) {
      if (at + 3 > rgce.length) return null
      const id = u16(rgce, at + 1)
      const name = BIFF_FUNCTION_IDS[id]
      const argc = name ? BIFF_FUNCTION_FIXED_ARGS[name] : undefined
      if (!name || argc === undefined || stack.length < argc) return null
      const args = stack.splice(stack.length - argc, argc)
      stack.push({ kind: 'call', name, args })
      at += 3
      continue
    }
    if (canonical === 0x22) {
      if (at + 4 > rgce.length) return null
      const argc = rgce[at + 1]! & 0x7f
      const id = u16(rgce, at + 2) & 0x7fff
      const name = BIFF_FUNCTION_IDS[id]
      if (!name || stack.length < argc) return null
      const args = stack.splice(stack.length - argc, argc)
      stack.push({ kind: 'call', name, args })
      at += 4
      continue
    }

    const primitive = readPrimitive(rgce, at, anchor)
    if (!primitive) return null
    if (typeof primitive.value === 'object') {
      const reference: FormulaReference = {
        row: primitive.value.row,
        column: primitive.value.column,
        rowAbsolute: primitive.value.rowAbsolute === true,
        columnAbsolute: primitive.value.columnAbsolute === true,
      }
      stack.push({ kind: 'reference', reference })
    } else if (typeof primitive.value === 'boolean') {
      stack.push({ kind: 'boolean', value: primitive.value })
    } else if (typeof primitive.value === 'string') {
      stack.push({ kind: 'string', value: primitive.value })
    } else {
      stack.push({ kind: 'number', value: primitive.value })
    }
    at = primitive.next
  }
  return stack.length === 1 ? stack[0]! : null
}

function readPrimitive(
  rgce: Uint8Array,
  at: number,
  anchor: Anchor,
): { value: number | string | boolean | ConditionalCellReference; next: number } | null {
  if (at >= rgce.length) return null
  const canonical = canonicalToken(rgce[at]!)
  if (canonical === 0x17) {
    if (at + 3 > rgce.length) return null
    const length = rgce[at + 1]!
    const flags = rgce[at + 2]!
    if ((flags & 0x0c) !== 0) return null
    const wide = (flags & 0x01) !== 0
    const bytes = wide ? length * 2 : length
    if (at + 3 + bytes > rgce.length) return null
    let value = ''
    if (wide) {
      value = new TextDecoder('utf-16le', { fatal: false }).decode(
        rgce.subarray(at + 3, at + 3 + bytes),
      )
    } else {
      for (let index = 0; index < length; index += 1) {
        value += String.fromCharCode(rgce[at + 3 + index] ?? 0)
      }
    }
    return { value, next: at + 3 + bytes }
  }
  if (canonical === 0x1d) {
    if (at + 2 > rgce.length) return null
    return { value: rgce[at + 1] !== 0, next: at + 2 }
  }
  if (canonical === 0x1e) {
    if (at + 3 > rgce.length) return null
    return { value: u16(rgce, at + 1), next: at + 3 }
  }
  if (canonical === 0x1f) {
    if (at + 9 > rgce.length) return null
    const view = new DataView(rgce.buffer, rgce.byteOffset, rgce.byteLength)
    return { value: view.getFloat64(at + 1, true), next: at + 9 }
  }
  if (canonical === 0x24 || canonical === 0x2c) {
    const reference = readReference(rgce, at, anchor)
    if (!reference) return null
    return { value: reference, next: at + 5 }
  }
  return null
}

function readReference(
  rgce: Uint8Array,
  at: number,
  anchor: Anchor,
): ConditionalCellReference | null {
  if (at + 5 > rgce.length) return null
  const rawRow = u16(rgce, at + 1)
  const columnBits = u16(rgce, at + 3)
  const rowRelative = (columnBits & 0x8000) !== 0
  const columnRelative = (columnBits & 0x4000) !== 0
  let rowOffset = rawRow
  let columnOffset = columnBits & 0xff
  if (rowRelative && rowOffset >= 32768) rowOffset -= 65536
  if (columnRelative && columnOffset >= 128) columnOffset -= 256
  const row = rowRelative ? anchor.row + rowOffset : rowOffset
  const column = columnRelative ? anchor.column + columnOffset : columnOffset
  if (row < 0 || column < 0 || row >= 1_048_576 || column >= 16_384) return null
  return {
    sheet: null,
    row: row + 1,
    column: column + 1,
    rowAbsolute: !rowRelative,
    columnAbsolute: !columnRelative,
  }
}

function canonicalToken(token: number): number {
  const base = token & 0x1f
  return (token & 0x60) !== 0 ? base + 0x20 : base
}

function readBorderStyle(style: StyleFragment, block: Uint8Array, palette: string[]): void {
  const first = u32(block, 0)
  const second = u32(block, 4)
  const codes = {
    left: first & 0x0f,
    right: (first >>> 4) & 0x0f,
    top: (first >>> 8) & 0x0f,
    bottom: (first >>> 12) & 0x0f,
  }
  const colors = {
    left: paletteColor((first >>> 16) & 0x7f, palette) ?? 'rgb(0, 0, 0)',
    right: paletteColor((first >>> 23) & 0x7f, palette) ?? 'rgb(0, 0, 0)',
    top: paletteColor(second & 0x7f, palette) ?? 'rgb(0, 0, 0)',
    bottom: paletteColor((second >>> 7) & 0x7f, palette) ?? 'rgb(0, 0, 0)',
  }
  const border: ResolvedStyle['border'] = {}
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    const code = codes[side]
    if (code === 0) continue
    const line: BorderSide = { color: colors[side], width: lineWidth(code) }
    const dash = lineDash(code)
    if (dash) line.dash = dash
    border[side] = line
  }
  if (Object.keys(border).length > 0) style.border = border
}

function paletteColor(index: number, palette: string[]): string | null {
  if (index < palette.length) return palette[index] ?? null
  return SYSTEM_COLORS[index] ?? null
}

function lineWidth(style: number): number {
  return style <= 1 ? 1 : style <= 5 ? 2 : 3
}

function lineDash(style: number): BorderSide['dash'] | undefined {
  if (style === 4) return 'dotted'
  if (style === 6) return 'double'
  if (style === 3 || (style >= 8 && style <= 13)) return 'dashed'
  return undefined
}

function readRule12(
  data: Uint8Array,
  ranges: MergeRange[],
  palette: string[],
): RawRule | null {
  if (ranges.length === 0 || data.length < 24) return null
  const type = data[12]!
  const cp = data[13]!
  const cce1 = u16(data, 14)
  const cce2 = u16(data, 16)
  const dxfSize = u32(data, 18)
  let at = 22
  const style: StyleFragment = {}
  if (dxfSize > 0) {
    if (dxfSize > data.length - at) return null
    const parsed = readDxf12(data.subarray(at, at + dxfSize), palette)
    if (!parsed) return null
    Object.assign(style, parsed)
    at += dxfSize
  } else {
    if (at + 2 > data.length) return null
    at += 2
  }
  if (cce1 > MAX_FORMULA || cce2 > MAX_FORMULA || at + cce1 + cce2 > data.length) return null
  const formula1 = data.subarray(at, at + cce1)
  at += cce1
  const formula2 = data.subarray(at, at + cce2)
  at += cce2
  if (at + 2 > data.length) return null
  const activeLength = u16(data, at)
  at += 2
  if (activeLength > MAX_FORMULA || at + activeLength > data.length) return null
  const activeFormula = data.subarray(at, at + activeLength)
  at += activeLength
  if (at + 6 > data.length) return null
  const flags = data[at]!
  const priority = u16(data, at + 1)
  const template = u16(data, at + 3)
  const templateSize = data[at + 5]!
  at += 6
  if (templateSize !== 16 || at + templateSize > data.length) return null
  const templateParams = data.subarray(at, at + templateSize)
  at += templateSize

  const body = data.subarray(at)
  const anchor: Anchor = { row: ranges[0]!.r1 - 1, column: ranges[0]!.c1 - 1 }
  const visual = type === 3 || type === 4 || type === 6
  let active: FormulaExpression | undefined
  if (activeLength > 0) {
    if (!visual) return null
    const expression = readFormula(activeFormula, anchor)
    if (!expression) return null
    active = expression
  }
  let test: RawRule['test'] | null = null

  if (type === 1) {
    if (template !== 0) return null
    test = readComparison(cp, formula1, formula2, anchor)
  } else if (type === 2) {
    if (formula2.length > 0) return null
    if (template === 1) {
      test = readFormulaTest(formula1, anchor)
    } else {
      test = readTemplateTest(template, templateParams, formula1)
    }
  } else if (type === 3) {
    if (template !== TEMPLATE_FOR_TYPE[type]) return null
    const stops = readGradient(body, palette)
    if (!stops) return null
    test = { kind: 'scale', stops }
  } else if (type === 4) {
    if (template !== TEMPLATE_FOR_TYPE[type]) return null
    test = readDataBar(body, palette)
  } else if (type === 5) {
    if (template !== TEMPLATE_FOR_TYPE[type] || cce1 !== 0 || cce2 !== 0) return null
    test = readCfFilter(body)
  } else if (type === 6) {
    if (template !== TEMPLATE_FOR_TYPE[type]) return null
    test = readIconSet12(body)
  }

  if (!test) return null
  return {
    ranges,
    style,
    ...(priority > 0 ? { priority } : {}),
    stopIfTrue: (flags & 0x02) !== 0,
    ...(active ? { active } : {}),
    test,
  }
}

function readGradient(data: Uint8Array, palette: string[]): RawStop[] | null {
  if (data.length < 6) return null
  const interpolation = data[3]!
  const gradient = data[4]!
  if (interpolation !== gradient || interpolation < 2 || interpolation > 3) return null
  let at = 6
  const stops: RawCfvo[] = []
  for (let index = 0; index < interpolation; index += 1) {
    const cfvo = readCfvo(data, at)
    if (!cfvo) return null
    stops.push(cfvo.stop)
    at = cfvo.next
    if (at + 8 > data.length) return null
    at += 8
  }
  const colors: string[] = []
  for (let index = 0; index < gradient; index += 1) {
    if (at + 24 > data.length) return null
    at += 8
    const color = readCfColor(data.subarray(at, at + 16), palette)
    if (!color) return null
    colors.push(color)
    at += 16
  }
  if (at !== data.length) return null
  const resolved: RawStop[] = []
  for (let index = 0; index < interpolation; index += 1) {
    resolved.push({ ...stops[index]!, color: colors[index]! })
  }
  return resolved
}

function readDataBar(
  data: Uint8Array,
  palette: string[],
): Extract<RawRule['test'], { kind: 'dataBar' }> | null {
  if (data.length < 22) return null
  const flags = data[3]!
  const showValue = (flags & 0x02) !== 0
  const rightToLeft = (flags & 0x01) !== 0
  const minLength = data[4]!
  const maxLength = data[5]!
  if (minLength > 100 || maxLength > 100 || maxLength < minLength) return null
  const color = readCfColor(data.subarray(6, 22), palette)
  if (!color) return null
  const first = readCfvo(data, 22)
  if (!first) return null
  const second = readCfvo(data, first.next)
  if (!second || second.next !== data.length) return null
  return {
    kind: 'dataBar',
    stops: [first.stop, second.stop],
    color,
    showValue,
    minLength,
    maxLength,
    ...(rightToLeft ? { direction: 'rightToLeft' as const } : {}),
  }
}

function readIconSet12(
  data: Uint8Array,
): Extract<RawRule['test'], { kind: 'iconSet' }> | null {
  if (data.length < 6) return null
  const count = data[3]!
  const name = ICON_SET_NAMES[data[4]!]
  if (!name || iconSetSize(name) !== count) return null
  const flags = data[5]!
  const showValue = (flags & 0x01) === 0
  const reverse = (flags & 0x04) !== 0
  const stops: RawCfvo[] = []
  let at = 6
  for (let index = 0; index < count; index += 1) {
    const cfvo = readCfvo(data, at)
    if (!cfvo) return null
    at = cfvo.next
    if (at + 5 > data.length) return null
    at += 5
    stops.push(cfvo.stop)
  }
  if (at !== data.length) return null
  return { kind: 'iconSet', iconSet: name, stops, showValue, reverse }
}

function readCfvo(
  data: Uint8Array,
  at: number,
): { stop: RawCfvo; next: number } | null {
  if (at + 3 > data.length) return null
  const type = data[at]!
  const cce = u16(data, at + 1)
  const cursor = at + 3
  if (cce > 0) {
    if (cursor + cce > data.length) return null
    const formula = formulaText(data.subarray(cursor, cursor + cce), {
      row: 1,
      column: 1,
    })
    if (formula === null) return null
    const next = cursor + cce
    if (type === 4) {
      return { stop: { kind: 'formula', value: 0, formula, formulaKind: 'percent' }, next }
    }
    if (type === 5) {
      return { stop: { kind: 'formula', value: 0, formula, formulaKind: 'percentile' }, next }
    }
    if (type === 1 || type === 7) return { stop: { kind: 'formula', value: 0, formula }, next }
    return null
  }
  if (type === 2) return { stop: { kind: 'min', value: 0 }, next: cursor }
  if (type === 3) return { stop: { kind: 'max', value: 0 }, next: cursor }
  if (cursor + 8 > data.length) return null
  const value = f64(data, cursor)
  if (!Number.isFinite(value)) return null
  const next = cursor + 8
  if (type === 1) return { stop: { kind: 'num', value }, next }
  if (type === 4) return { stop: { kind: 'percent', value: value / 100 }, next }
  if (type === 5) return { stop: { kind: 'percentile', value: value / 100 }, next }
  return null
}

function readCfColor(data: Uint8Array, palette: string[]): string | null {
  if (data.length < 16) return null
  const type = u32(data, 0)
  const value = u32(data, 4)
  const tint = f64(data, 8)
  if (!Number.isFinite(tint) || tint < -1 || tint > 1) return null
  let base: string | null = null
  if (type === 1) {
    base = paletteColor(value & 0x7f, palette)
  } else if (type === 2) {
    base = `rgb(${value & 0xff}, ${(value >>> 8) & 0xff}, ${(value >>> 16) & 0xff})`
  } else if (type === 3) {
    base = resolveColor({ theme: String(value) }, DEFAULT_THEME)
  }
  if (!base) return null
  return tint === 0 ? base : tintColor(base, tint)
}

function readDxfn(data: Uint8Array, palette: string[]): { style: StyleFragment; length: number } | null {
  if (data.length < 6) return null
  const style: StyleFragment = {}
  const low = u32(data, 0)
  const high = u16(data, 4)
  const bit = (index: number): boolean =>
    index < 32 ? ((low >>> index) & 1) !== 0 : ((high >>> (index - 32)) & 1) !== 0
  let at = 6

  if (bit(25)) {
    if (at + 2 > data.length) return null
    if (bit(32)) {
      const cb = u16(data, at)
      if (cb < 2 || at + cb > data.length) return null
      at += cb
    } else {
      at += 2
    }
  }
  if (bit(26)) {
    if (at + 118 > data.length) return null
    readDxfFont(style, data.subarray(at, at + 118), palette)
    at += 118
  }
  if (bit(27)) {
    if (at + 8 > data.length) return null
    readDxfAlignment(style, data.subarray(at, at + 8))
    at += 8
  }
  if (bit(28)) {
    if (at + 8 > data.length) return null
    readBorderStyle(style, data.subarray(at, at + 8), palette)
    at += 8
  }
  if (bit(29)) {
    if (at + 4 > data.length) return null
    readDxfPattern(style, data.subarray(at, at + 4), palette)
    at += 4
  }
  if (bit(30)) {
    if (at + 2 > data.length) return null
    at += 2
  }
  return { style, length: at }
}

function readDxf12(data: Uint8Array, palette: string[]): StyleFragment | null {
  const parsed = readDxfn(data, palette)
  if (!parsed) return null
  if (parsed.length < data.length) {
    applyXfExtColors(parsed.style, data.subarray(parsed.length), palette)
  }
  return parsed.style
}

function readDxfFont(style: StyleFragment, block: Uint8Array, palette: string[]): void {
  const ts = u32(block, 68)
  const weight = u16(block, 72)
  const icv = u32(block, 80)
  const tsNinch = u32(block, 88)
  const weightNinch = u32(block, 100)
  if (weightNinch === 0 && weight >= 700 && weight <= 1000) style.bold = true
  if ((tsNinch & 0x02) === 0 && (ts & 0x02) !== 0) style.italic = true
  if (icv <= 0x7fff) {
    const color = paletteColor(icv, palette)
    if (color) style.color = color
  }
}

function readDxfAlignment(style: StyleFragment, block: Uint8Array): void {
  const bits = block[0]!
  const horizontal = bits & 0x07
  if (horizontal === 1) style.align = 'left'
  else if (horizontal === 2) style.align = 'center'
  else if (horizontal === 3) style.align = 'right'
  const vertical = (bits >>> 4) & 0x07
  if (vertical === 0) style.valign = 'top'
  else if (vertical === 1) style.valign = 'middle'
  else if (vertical === 2) style.valign = 'bottom'
}

function readDxfPattern(style: StyleFragment, block: Uint8Array, palette: string[]): void {
  const value = u32(block, 0)
  const pattern = (value >>> 10) & 0x3f
  if (pattern === 0) return
  const foreground = (value >>> 16) & 0x7f
  const background = (value >>> 23) & 0x7f
  const fill = resolveBinaryPatternFill(
    pattern,
    paletteColor(foreground, palette),
    paletteColor(background, palette),
  )
  if (!fill) return
  style.fill = fill.fill
  if (fill.fillPattern) style.fillPattern = fill.fillPattern
}

type XfExtColors = {
  text?: string
  fillForeground?: string
  fillBackground?: string
  border?: Partial<Record<'top' | 'bottom' | 'left' | 'right', string>>
}

function applyXfExtColors(style: StyleFragment, data: Uint8Array, palette: string[]): void {
  const colors = readXfExtColors(data, palette)
  if (colors.text) style.color = colors.text
  if (colors.fillForeground !== undefined || colors.fillBackground !== undefined) {
    if (style.fillPattern) {
      const background =
        colors.fillBackground !== undefined
          ? colors.fillBackground
          : style.fillPattern.background
      style.fillPattern = {
        ...style.fillPattern,
        foreground: colors.fillForeground ?? style.fillPattern.foreground,
        background,
      }
      style.fill = background
    } else {
      const fill = colors.fillForeground ?? colors.fillBackground
      if (fill) style.fill = fill
    }
  }
  if (colors.border && style.border) {
    for (const side of ['top', 'bottom', 'left', 'right'] as const) {
      const color = colors.border[side]
      const current = style.border[side]
      if (color && current) style.border[side] = { ...current, color }
    }
  }
}

function readXfExtColors(data: Uint8Array, palette: string[]): XfExtColors {
  const colors: XfExtColors = {}
  if (data.length < 8) return colors
  const count = u16(data, 6)
  const border: Partial<Record<'top' | 'bottom' | 'left' | 'right', string>> = {}
  let at = 8
  for (let index = 0; index < count; index += 1) {
    if (at + 4 > data.length) break
    const type = u16(data, at)
    const cb = u16(data, at + 2)
    if (cb < 4 || at + cb > data.length) break
    const color = readFullColorExt(data.subarray(at + 4, at + cb), palette)
    if (color) {
      if (type === 0x0004) colors.fillForeground = color
      else if (type === 0x0005) colors.fillBackground = color
      else if (type === 0x0007) border.top = color
      else if (type === 0x0008) border.bottom = color
      else if (type === 0x0009) border.left = color
      else if (type === 0x000a) border.right = color
      else if (type === 0x000d) colors.text = color
    }
    at += cb
  }
  if (Object.keys(border).length > 0) colors.border = border
  return colors
}

function readFullColorExt(data: Uint8Array, palette: string[]): string | null {
  if (data.length < 8) return null
  const type = u16(data, 0)
  const rawTint = u16(data, 2)
  const signedTint = rawTint >= 0x8000 ? rawTint - 0x10000 : rawTint
  const value = u32(data, 4)
  let base: string | null = null
  if (type === 1) {
    base = paletteColor(value & 0x7f, palette)
  } else if (type === 2) {
    base = `rgb(${data[4] ?? 0}, ${data[5] ?? 0}, ${data[6] ?? 0})`
  } else if (type === 3) {
    base = resolveColor({ theme: String(value) }, DEFAULT_THEME)
  }
  if (!base) return null
  if (signedTint === 0) return base
  const tint = signedTint > 0 ? signedTint / 32767 : signedTint / 32768
  return tintColor(base, tint)
}

function formulaText(rgce: Uint8Array, anchor: Anchor): string | null {
  if (rgce.length === 0) return null
  const stack: string[] = []
  let at = 0
  while (at < rgce.length) {
    const token = rgce[at]!
    const canonical = canonicalToken(token)
    const operator = BIFF_BINARY_OPERATORS[canonical]
    if (operator) {
      if (stack.length < 2) return null
      const right = stack.pop()!
      const left = stack.pop()!
      stack.push(`(${left}${operator}${right})`)
      at += 1
      continue
    }
    if (canonical === 0x12 || canonical === 0x13 || canonical === 0x14) {
      if (stack.length < 1) return null
      const value = stack.pop()!
      const unary = canonical === 0x12 ? '+' : canonical === 0x13 ? '-' : '%'
      stack.push(unary === '%' ? `(${value}%)` : `(${unary}${value})`)
      at += 1
      continue
    }
    if (canonical === 0x15) {
      at += 1
      continue
    }
    if (canonical === 0x19) {
      if (at + 4 > rgce.length) return null
      if (!ATTRIBUTE_NOOPS.has(rgce[at + 1]!)) return null
      at += 4
      continue
    }
    if (canonical === 0x21) {
      if (at + 3 > rgce.length) return null
      const id = u16(rgce, at + 1)
      const name = BIFF_FUNCTION_IDS[id] ?? BIFF_THRESHOLD_FUNCTION_IDS[id]
      const argc = name ? BIFF_FUNCTION_FIXED_ARGS[name] : undefined
      if (!name || argc === undefined || stack.length < argc) return null
      const args = stack.splice(stack.length - argc, argc)
      stack.push(`${name}(${args.join(',')})`)
      at += 3
      continue
    }
    if (canonical === 0x22) {
      if (at + 4 > rgce.length) return null
      const argc = rgce[at + 1]! & 0x7f
      const id = u16(rgce, at + 2) & 0x7fff
      const name = BIFF_FUNCTION_IDS[id] ?? BIFF_THRESHOLD_FUNCTION_IDS[id]
      if (!name || stack.length < argc) return null
      const args = stack.splice(stack.length - argc, argc)
      stack.push(`${name}(${args.join(',')})`)
      at += 4
      continue
    }
    if (canonical === 0x1e) {
      if (at + 3 > rgce.length) return null
      stack.push(String(u16(rgce, at + 1)))
      at += 3
      continue
    }
    if (canonical === 0x1f) {
      if (at + 9 > rgce.length) return null
      const value = f64(rgce, at + 1)
      if (!Number.isFinite(value)) return null
      stack.push(String(value))
      at += 9
      continue
    }
    if (canonical === 0x25) {
      if (at + 9 > rgce.length) return null
      const rowFirst = u16(rgce, at + 1)
      const rowLast = u16(rgce, at + 3)
      const colFirstBits = u16(rgce, at + 5)
      const colLastBits = u16(rgce, at + 7)
      if ((colFirstBits & 0xc000) !== 0 || (colLastBits & 0xc000) !== 0) return null
      const colFirst = colFirstBits & 0x3fff
      const colLast = colLastBits & 0x3fff
      if (rowFirst > rowLast || colFirst > colLast) return null
      const from = referenceText({
        sheet: null,
        row: rowFirst + 1,
        column: colFirst + 1,
        rowAbsolute: true,
        columnAbsolute: true,
      })
      const to = referenceText({
        sheet: null,
        row: rowLast + 1,
        column: colLast + 1,
        rowAbsolute: true,
        columnAbsolute: true,
      })
      stack.push(`${from}:${to}`)
      at += 9
      continue
    }
    if (canonical === 0x24 || canonical === 0x2c) {
      const reference = readReference(rgce, at, anchor)
      if (!reference) return null
      stack.push(referenceText(reference))
      at += 5
      continue
    }
    return null
  }
  return stack.length === 1 ? stack[0]! : null
}

function referenceText(reference: ConditionalCellReference): string {
  let column = Math.max(1, reference.column)
  let name = ''
  while (column > 0) {
    const remainder = (column - 1) % 26
    name = String.fromCharCode(65 + remainder) + name
    column = Math.floor((column - 1) / 26)
  }
  return `${reference.columnAbsolute ? '$' : ''}${name}${reference.rowAbsolute ? '$' : ''}${reference.row}`
}

function u16(data: Uint8Array, at: number): number {
  return (data[at] ?? 0) | ((data[at + 1] ?? 0) << 8)
}

function u32(data: Uint8Array, at: number): number {
  return (
    ((data[at] ?? 0) |
      ((data[at + 1] ?? 0) << 8) |
      ((data[at + 2] ?? 0) << 16) |
      ((data[at + 3] ?? 0) << 24)) >>>
    0
  )
}

function f64(data: Uint8Array, at: number): number {
  return new DataView(data.buffer, data.byteOffset, data.byteLength).getFloat64(at, true)
}

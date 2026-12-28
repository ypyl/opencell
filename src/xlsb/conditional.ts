import type { ConditionalCellReference } from '../model/conditional'
import {
  BIFF_BINARY_OPERATORS as FORMULA_BINARY_OPERATORS,
  BIFF_FUNCTION_FIXED_ARGS as FORMULA_FIXED_ARGS,
  BIFF_FUNCTION_IDS as FORMULA_FUNCTION_IDS,
  BIFF_THRESHOLD_FUNCTION_IDS,
  type FormulaExpression,
} from '../model/conditional-formula'
import type { TimePeriod } from '../model/conditional-time'
import { iconSetSize, type IconChoice } from '../model/conditional-icon'
import { clampRange, type MergeRange } from '../model/types'
import type { RawRule, RawStop, StyleFragment } from '../xlsx/conditional'
import type { ThemeScheme } from '../xlsx/theme'
import { readBinaryColor } from './fragments'
import { BinaryReader } from './reader'

const BEGIN_CONDITIONAL = 0x01cd
const END_CONDITIONAL = 0x01ce
const BEGIN_CF_RULE = 0x01cf
const END_CF_RULE = 0x01d0
const BEGIN_ICONSET = 0x01d1
const END_ICONSET = 0x01d2
const BEGIN_DATABAR = 0x01d3
const END_DATABAR = 0x01d4
const BEGIN_COLOR_SCALE = 0x01d5
const END_COLOR_SCALE = 0x01d6
const CFVO = 0x01d7
const COLOR = 0x0234
const CF_RULE_EXT = 0x047a

const BEGIN_CONDITIONAL_FORMATTINGS_14 = 0x046f
const END_CONDITIONAL_FORMATTINGS_14 = 0x0470
const BEGIN_CONDITIONAL_14 = 0x0416
const END_CONDITIONAL_14 = 0x0417
const BEGIN_CF_RULE_14 = 0x0418
const END_CF_RULE_14 = 0x0419
const CFVO_14 = 0x041a
const BEGIN_DATABAR_14 = 0x041b
const BEGIN_ICONSET_14 = 0x041c
const COLOR_14 = 0x041f
const CF_ICON = 0x0458
const END_ICONSET_14 = 0x0483
const END_DATABAR_14 = 0x0484
const BEGIN_COLOR_SCALE_14 = 0x0485
const END_COLOR_SCALE_14 = 0x0486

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

const MAX_RANGES = 8192

type Anchor = { row: number; column: number }

type RawStopValue = Omit<RawStop, 'color'>

type DataBarColorSlot = 'positive' | 'border' | 'negative' | 'negativeBorder' | 'axis'

type PendingDataBar = {
  minLength: number
  maxLength: number
  showValue: boolean
  gradient?: boolean
  positiveColor?: string
  direction?: 'leftToRight' | 'rightToLeft'
  axisPosition?: 'midpoint' | 'none'
  borderColor?: string
  negativeColor?: string
  negativeBorderColor?: string
  axisColor?: string
  slots: DataBarColorSlot[]
  slot: number
}

type PendingRule = {
  ranges: MergeRange[]
  style: StyleFragment
  type: number
  priority: number
  stopIfTrue: boolean
  active?: FormulaExpression
  test: RawRule['test'] | null
  scaleStops: RawStopValue[]
  colors: (string | null)[]
  inScale: boolean
  inDataBar: boolean
  dataBar: PendingDataBar | null
  inIconSet: boolean
  iconSet: {
    name: string
    showValue: boolean
    reverse: boolean
    custom?: boolean
  } | null
  customIcons: IconChoice[]
  invalid: boolean
}

type TokenValue = {
  operand: number | string | ConditionalCellReference
  text: string
  next: number
}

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

/**
 * Reads the conditional-formatting records of one binary sheet against the
 * differential formats from its style part.
 */
export class XlsbConditional {
  private readonly pending: PendingRule[] = []
  private readonly guidTargets = new Map<string, PendingRule>()
  private currentFormat: MergeRange[] | null = null
  private currentRule: PendingRule | null = null
  private extensionTarget: PendingRule | null = null

  constructor(
    private readonly fragments: Map<number, StyleFragment>,
    private readonly theme: ThemeScheme,
  ) {}

  handle(id: number, data: Uint8Array): void {
    try {
      switch (id) {
        case BEGIN_CONDITIONAL:
          this.currentRule = null
          this.extensionTarget = null
          this.currentFormat = readRanges(data)
          break
        case END_CONDITIONAL:
          this.currentRule = null
          this.extensionTarget = null
          this.currentFormat = null
          break
        case BEGIN_CONDITIONAL_FORMATTINGS_14:
          this.currentRule = null
          this.extensionTarget = null
          this.currentFormat = null
          break
        case END_CONDITIONAL_FORMATTINGS_14:
          this.currentRule = null
          this.extensionTarget = null
          this.currentFormat = null
          break
        case BEGIN_CONDITIONAL_14:
          this.currentRule = null
          this.extensionTarget = null
          this.currentFormat = readFrtHeader(new BinaryReader(data))?.ranges ?? null
          break
        case END_CONDITIONAL_14:
          this.currentRule = null
          this.extensionTarget = null
          this.currentFormat = null
          break
        case BEGIN_CF_RULE: {
          this.currentRule = null
          this.extensionTarget = null
          if (!this.currentFormat || this.currentFormat.length === 0) break
          this.currentRule = readRule(data, this.currentFormat, this.fragments)
          break
        }
        case BEGIN_CF_RULE_14: {
          this.currentRule = null
          this.extensionTarget = null
          const parsed = readRule14(
            data,
            this.currentFormat,
            this.fragments,
            this.guidTargets,
          )
          this.currentRule = parsed.rule
          this.extensionTarget = parsed.extensionTarget
          break
        }
        case CF_RULE_EXT: {
          if (!this.currentRule) break
          const key = guidKey(data, 4)
          if (key) this.guidTargets.set(key, this.currentRule)
          break
        }
        case BEGIN_ICONSET:
          if (this.currentRule) {
            this.currentRule.iconSet = null
            this.currentRule.customIcons = []
            if (data.length >= 6) {
              const reader = new BinaryReader(data)
              const set = reader.u32()
              const flags = reader.u16()
              const name = ICON_SET_NAMES[set]
              if (name) {
                this.currentRule.iconSet = {
                  name,
                  showValue: (flags & 0x02) === 0,
                  reverse: (flags & 0x04) !== 0,
                }
              }
            }
            this.currentRule.inIconSet = true
          }
          break
        case BEGIN_ICONSET_14:
          if (this.currentRule) {
            this.currentRule.iconSet = readIconSet14(data)
            this.currentRule.customIcons = []
            this.currentRule.inIconSet = true
          }
          break
        case END_ICONSET:
        case END_ICONSET_14:
          if (this.currentRule) this.currentRule.inIconSet = false
          break
        case CF_ICON:
          if (this.currentRule?.inIconSet && this.currentRule.iconSet?.custom) {
            const icon = readCfIcon(data)
            if (!icon || this.currentRule.customIcons.length >= 5) this.currentRule.iconSet = null
            else this.currentRule.customIcons.push(icon)
          }
          break
        case BEGIN_DATABAR:
          if (this.currentRule) {
            if (data.length >= 3) {
              const reader = new BinaryReader(data)
              const minLength = Math.min(100, reader.u8())
              const maxLength = Math.max(minLength, Math.min(100, reader.u8()))
              const showValue = reader.u8() !== 0
              this.currentRule.dataBar = {
                minLength,
                maxLength,
                showValue,
                slots: ['positive'],
                slot: 0,
              }
            } else {
              this.currentRule.dataBar = null
            }
            this.currentRule.inDataBar = true
          }
          break
        case BEGIN_DATABAR_14:
          if (this.currentRule) {
            if (!applyDataBar14(this.currentRule, data, true)) this.currentRule.dataBar = null
            this.currentRule.inDataBar = true
          } else if (this.extensionTarget) {
            if (!applyDataBar14(this.extensionTarget, data, false)) this.extensionTarget = null
            else this.extensionTarget.inDataBar = true
          }
          break
        case END_DATABAR:
          if (this.currentRule) this.currentRule.inDataBar = false
          break
        case END_DATABAR_14:
          if (this.currentRule) this.currentRule.inDataBar = false
          if (this.extensionTarget) this.extensionTarget.inDataBar = false
          this.extensionTarget = null
          break
        case BEGIN_COLOR_SCALE:
        case BEGIN_COLOR_SCALE_14:
          if (this.currentRule) this.currentRule.inScale = true
          break
        case END_COLOR_SCALE:
        case END_COLOR_SCALE_14:
          if (this.currentRule) this.currentRule.inScale = false
          break
        case CFVO:
          if (this.currentRule?.inScale || this.currentRule?.inDataBar || this.currentRule?.inIconSet) {
            const stop = readCfvo(data)
            if (stop && this.currentRule.scaleStops.length < 5) this.currentRule.scaleStops.push(stop)
          }
          break
        case CFVO_14:
          if (this.currentRule && (this.currentRule.inScale || this.currentRule.inDataBar || this.currentRule.inIconSet)) {
            const stop = readCfvo14(data)
            if (stop && this.currentRule.scaleStops.length < 5) this.currentRule.scaleStops.push(stop)
            else if (!stop) {
              this.currentRule.invalid = true
              if (this.currentRule.inIconSet) this.currentRule.iconSet = null
            }
          }
          break
        case COLOR:
          if (this.currentRule?.inDataBar) {
            applyDataBarColor(this.currentRule, readBinaryColor(data, 0, this.theme))
          } else if (this.currentRule?.inScale) {
            if (this.currentRule.colors.length < 3) {
              this.currentRule.colors.push(readBinaryColor(data, 0, this.theme))
            }
          }
          break
        case COLOR_14: {
          const target = this.currentRule ?? this.extensionTarget
          if (target?.inDataBar) {
            const color = data.length >= 12 ? readBinaryColor(data, 4, this.theme) : null
            if (!color && target === this.currentRule) target.invalid = true
            applyDataBarColor(target, color)
          } else if (this.currentRule?.inScale) {
            if (this.currentRule.colors.length < 3) {
              const color = data.length >= 12 ? readBinaryColor(data, 4, this.theme) : null
              if (!color) this.currentRule.invalid = true
              this.currentRule.colors.push(color)
            }
          }
          break
        }
        case END_CF_RULE:
        case END_CF_RULE_14:
          this.finishRule()
          break
        default:
          break
      }
    } catch {
      if (id === BEGIN_CONDITIONAL || id === BEGIN_CONDITIONAL_14) this.currentFormat = null
      if (id === BEGIN_CF_RULE || id === BEGIN_CF_RULE_14) {
        this.currentRule = null
        this.extensionTarget = null
      }
      if (id === CFVO_14 && this.currentRule) this.currentRule.invalid = true
      if (id === BEGIN_ICONSET_14 || id === CF_ICON) {
        if (this.currentRule) this.currentRule.iconSet = null
      }
    }
  }

  private finishRule(): void {
    const rule = this.currentRule
    this.currentRule = null
    this.extensionTarget = null
    if (!rule || rule.invalid) return
    if (rule.type === 3) {
      const stops: RawStop[] = []
      for (let index = 0; index < rule.scaleStops.length; index += 1) {
        const stop = rule.scaleStops[index]
        const color = rule.colors[index]
        if (stop && color) stops.push({ ...stop, color })
      }
      if (stops.length === rule.scaleStops.length && stops.length >= 2) {
        rule.test = { kind: 'scale', stops }
      }
    } else if (rule.type === 4) {
      const stops = rule.scaleStops.slice(0, 2)
      const bar = rule.dataBar
      const color = bar?.positiveColor
      if (stops.length >= 2 && color && bar) {
        rule.test = {
          kind: 'dataBar',
          stops,
          color,
          showValue: bar.showValue,
          minLength: bar.minLength,
          maxLength: bar.maxLength,
          ...(bar.gradient ? { gradient: true } : {}),
          ...(bar.direction ? { direction: bar.direction } : {}),
          ...(bar.axisPosition ? { axisPosition: bar.axisPosition } : {}),
          ...(bar.borderColor ? { borderColor: bar.borderColor } : {}),
          ...(bar.negativeColor ? { negativeColor: bar.negativeColor } : {}),
          ...(bar.negativeBorderColor ? { negativeBorderColor: bar.negativeBorderColor } : {}),
          ...(bar.axisColor ? { axisColor: bar.axisColor } : {}),
        }
      }
    } else if (rule.type === 6) {
      if (rule.iconSet && rule.scaleStops.length >= 2) {
        if (rule.iconSet.custom) {
          if (rule.customIcons.length === rule.scaleStops.length) {
            rule.test = {
              kind: 'iconSet',
              iconSet: rule.iconSet.name,
              stops: rule.scaleStops,
              showValue: rule.iconSet.showValue,
              reverse: rule.iconSet.reverse,
              icons: rule.customIcons,
            }
          }
        } else if (rule.customIcons.length === 0) {
          rule.test = {
            kind: 'iconSet',
            iconSet: rule.iconSet.name,
            stops: rule.scaleStops,
            showValue: rule.iconSet.showValue,
            reverse: rule.iconSet.reverse,
          }
        }
      }
    }
    if (rule.test) this.pending.push(rule)
  }

  rules(rows: number, columns: number): RawRule[] {
    const resolved: RawRule[] = []
    for (const rule of this.pending) {
      if (!rule.test) continue
      const ranges: MergeRange[] = []
      for (const range of rule.ranges) {
        const clamped = clampRange(range, rows, columns)
        if (clamped) ranges.push(clamped)
      }
      if (ranges.length === 0) continue
      resolved.push({
        ranges,
        style: rule.style,
        test: rule.test,
        priority: rule.priority,
        stopIfTrue: rule.stopIfTrue,
        ...(rule.active ? { active: rule.active } : {}),
      })
    }
    return resolved.sort(
      (left, right) =>
        (left.priority ?? Number.MAX_SAFE_INTEGER) - (right.priority ?? Number.MAX_SAFE_INTEGER),
    )
  }
}

function readRanges(data: Uint8Array): MergeRange[] {
  const reader = new BinaryReader(data)
  reader.u32() // rule count
  reader.u32() // pivot flag
  const count = reader.i32()
  if (count <= 0 || count > MAX_RANGES || count > Math.floor(reader.remaining / 16)) return []
  const ranges: MergeRange[] = []
  for (let index = 0; index < count; index += 1) {
    const r1 = reader.u32() + 1
    const r2 = reader.u32() + 1
    const c1 = reader.u32() + 1
    const c2 = reader.u32() + 1
    ranges.push({
      r1: Math.min(r1, r2),
      c1: Math.min(c1, c2),
      r2: Math.max(r1, r2),
      c2: Math.max(c1, c2),
    })
  }
  return ranges
}

function applyDataBar14(rule: PendingRule, data: Uint8Array, direct: boolean): boolean {
  if (data.length < 11) return false
  const directionByte = data[7] ?? 0
  const axisByte = data[8] ?? 0
  if (directionByte > 2 || axisByte > 2) return false
  const minLength = Math.min(100, data[4] ?? 0)
  const maxLength = Math.max(minLength, Math.min(100, data[5] ?? 0))
  const showValue = (data[6] ?? 0) !== 0
  const flags = (data[9] ?? 0) | ((data[10] ?? 0) << 8)
  const border = (flags & 0x01) !== 0
  const gradient = (flags & 0x02) !== 0
  const customNegative = (flags & 0x04) !== 0
  const customNegativeBorder = (flags & 0x08) !== 0
  const slots: DataBarColorSlot[] = []
  if (direct) slots.push('positive')
  if (border) slots.push('border')
  if (customNegative) slots.push('negative')
  if (customNegativeBorder && border) slots.push('negativeBorder')
  if (axisByte !== 2) slots.push('axis')
  rule.dataBar = {
    minLength,
    maxLength,
    showValue,
    ...(gradient ? { gradient: true } : {}),
    ...(directionByte === 1
      ? { direction: 'leftToRight' as const }
      : directionByte === 2
        ? { direction: 'rightToLeft' as const }
        : {}),
    ...(axisByte === 1
      ? { axisPosition: 'midpoint' as const }
      : axisByte === 2
        ? { axisPosition: 'none' as const }
        : {}),
    slots,
    slot: 0,
  }
  syncDataBar(rule)
  return true
}

function applyDataBarColor(rule: PendingRule, color: string | null): void {
  const bar = rule.dataBar
  if (!bar) return
  const slot = bar.slots[bar.slot]
  if (!slot) return
  bar.slot += 1
  if (!color) return
  if (slot === 'positive') bar.positiveColor = color
  else if (slot === 'border') bar.borderColor = color
  else if (slot === 'negative') bar.negativeColor = color
  else if (slot === 'negativeBorder') bar.negativeBorderColor = color
  else bar.axisColor = color
  syncDataBar(rule)
}

function syncDataBar(rule: PendingRule): void {
  const bar = rule.dataBar
  if (!bar || rule.test?.kind !== 'dataBar') return
  rule.test = {
    ...rule.test,
    showValue: bar.showValue,
    minLength: bar.minLength,
    maxLength: bar.maxLength,
    ...(bar.gradient ? { gradient: true } : {}),
    ...(bar.positiveColor ? { color: bar.positiveColor } : {}),
    ...(bar.direction ? { direction: bar.direction } : {}),
    ...(bar.axisPosition ? { axisPosition: bar.axisPosition } : {}),
    ...(bar.borderColor ? { borderColor: bar.borderColor } : {}),
    ...(bar.negativeColor ? { negativeColor: bar.negativeColor } : {}),
    ...(bar.negativeBorderColor ? { negativeBorderColor: bar.negativeBorderColor } : {}),
    ...(bar.axisColor ? { axisColor: bar.axisColor } : {}),
  }
}

function guidKey(data: Uint8Array, at: number): string | null {
  if (at + 16 > data.length) return null
  let key = ''
  for (let index = 0; index < 16; index += 1) {
    key += data[at + index]!.toString(16).padStart(2, '0')
  }
  return key
}

function readRule(
  data: Uint8Array,
  ranges: MergeRange[],
  fragments: Map<number, StyleFragment>,
): PendingRule {
  const reader = new BinaryReader(data)
  const type = reader.u32()
  const template = reader.u32()
  const dxfId = reader.u32()
  const priority = reader.i32()
  const param = reader.u32()
  reader.u32() // reserved1
  reader.u32() // reserved2
  const flags = reader.u16()
  const has1 = reader.u32()
  const has2 = reader.u32()
  const has3 = reader.u32()
  const strParam = reader.nullableWideString()
  const anchor: Anchor = { row: ranges[0]?.r1 ?? 1, column: ranges[0]?.c1 ?? 1 }
  const formula1 = has1 ? readParsedFormula(reader) : null
  const formula2 = has2 ? readParsedFormula(reader) : null
  const formula3 = has3 ? readParsedFormula(reader) : null

  const style = dxfId === 0xffffffff ? {} : (fragments.get(dxfId) ?? {})
  let test: RawRule['test'] | null = null
  if (type === 1 && template === 0) {
    test = readComparison(param, formula1, formula2, anchor)
  } else if (type === 5 && template === 5) {
    test = readRank(param, flags)
  } else if (type === 2) {
    if (template === 8) test = readText(param, strParam)
    else if (template === 1) {
      const expression = readBinaryFormula(formula1, anchor)
      if (expression) test = { kind: 'formula', expression }
    } else {
      const period = TIME_PERIOD_TEMPLATES[template]
      if (period) test = { kind: 'timePeriod', period }
      else test = readExpressionRule(param, template)
    }
  }
  let active: FormulaExpression | undefined
  let invalid = false
  if (type === 3 || type === 4 || type === 6) {
    if (has3 && !formula3) {
      invalid = true
    } else if (formula3) {
      const expression = readBinaryFormula(formula3, anchor)
      if (expression) active = expression
      else invalid = true
    }
  }
  return {
    ranges,
    style,
    type,
    priority: priority > 0 ? priority : Number.MAX_SAFE_INTEGER,
    stopIfTrue: (flags & 0x02) !== 0,
    ...(active ? { active } : {}),
    test,
    scaleStops: [],
    colors: [],
    inScale: false,
    inDataBar: false,
    dataBar: null,
    inIconSet: false,
    iconSet: null,
    customIcons: [],
    invalid,
  }
}

type Rule14Read = { rule: PendingRule | null; extensionTarget: PendingRule | null }

function readRule14(
  data: Uint8Array,
  ranges: MergeRange[] | null,
  fragments: Map<number, StyleFragment>,
  guidTargets: Map<string, PendingRule>,
): Rule14Read {
  const reader = new BinaryReader(data)
  const header = readFrtHeader(reader)
  if (!header) return { rule: null, extensionTarget: null }
  const type = reader.u32()
  const template = reader.u32()
  const dxfId = reader.u32()
  const priority = reader.i32()
  const param = reader.u32()
  reader.u32() // reserved1
  reader.u32() // reserved2
  const flags = reader.u16()
  const has1 = reader.u32()
  const has2 = reader.u32()
  const has3 = reader.u32()
  reader.u32() // unused1
  const guid = reader.bytes(16)
  const hasGuid = reader.u32()
  const strParam = reader.nullableWideString()

  if (priority === -1) {
    if (type !== 4 || hasGuid !== 1) return { rule: null, extensionTarget: null }
    const key = guidKey(guid, 0)
    const target = key ? guidTargets.get(key) : undefined
    return { rule: null, extensionTarget: target ?? null }
  }
  if (priority <= 0 || !ranges || ranges.length === 0) {
    return { rule: null, extensionTarget: null }
  }

  const anchor: Anchor = { row: ranges[0]?.r1 ?? 1, column: ranges[0]?.c1 ?? 1 }
  let test: RawRule['test'] | null = null
  let active: FormulaExpression | undefined
  const visual =
    (type === 3 && template === 2) ||
    (type === 4 && (template === 3 || template === 0)) ||
    (type === 6 && template === 4)

  if (visual) {
    if (has1 !== 0 || has2 !== 0 || header.formulas.length > 1) {
      return { rule: null, extensionTarget: null }
    }
    if (header.formulas.length === 1) {
      if (has3 === 0) return { rule: null, extensionTarget: null }
      const expression = readBinaryFormula(header.formulas[0]!, anchor)
      if (!expression) return { rule: null, extensionTarget: null }
      active = expression
    } else if (has3 !== 0) {
      return { rule: null, extensionTarget: null }
    }
  } else if (type === 1 && template === 0) {
    if (has3 !== 0) return { rule: null, extensionTarget: null }
    test = readComparison(
      param,
      header.formulas[0] ?? null,
      header.formulas[1] ?? null,
      anchor,
    )
  } else if (type === 2) {
    if (has3 !== 0) return { rule: null, extensionTarget: null }
    if (template === 1) {
      const expression = readBinaryFormula(header.formulas[0] ?? null, anchor)
      if (expression) test = { kind: 'formula', expression }
    } else if (template === 8) {
      test = readText(param, strParam)
    } else {
      const period = TIME_PERIOD_TEMPLATES[template]
      if (period) test = { kind: 'timePeriod', period }
      else test = readExpressionRule(param, template)
    }
  } else if (type === 5 && template === 5) {
    if (has1 !== 0 || has2 !== 0 || has3 !== 0 || header.formulas.length > 0) {
      return { rule: null, extensionTarget: null }
    }
    test = readRank(param, flags)
  } else {
    return { rule: null, extensionTarget: null }
  }

  if ((type === 1 || type === 2 || type === 5) && !test) {
    return { rule: null, extensionTarget: null }
  }
  return {
    rule: {
      ranges,
      style: dxfId === 0xffffffff ? {} : (fragments.get(dxfId) ?? {}),
      type,
      priority: priority > 0 ? priority : Number.MAX_SAFE_INTEGER,
      stopIfTrue: (flags & 0x02) !== 0,
      ...(active ? { active } : {}),
      test,
      scaleStops: [],
      colors: [],
      inScale: false,
      inDataBar: false,
      dataBar: null,
      inIconSet: false,
      iconSet: null,
      customIcons: [],
      invalid: false,
    },
    extensionTarget: null,
  }
}

type FrtHeader = {
  ranges: MergeRange[]
  formulas: Uint8Array[]
}

function readFrtHeader(reader: BinaryReader): FrtHeader | null {
  const flags = reader.u32()
  if ((flags & ~0x0f) !== 0 || (flags & 0x08) !== 0) return null
  if ((flags & 0x01) !== 0) {
    const count = reader.u32()
    if (count > MAX_RANGES) return null
    reader.skip(count * 20)
  }
  const ranges: MergeRange[] = []
  if ((flags & 0x02) !== 0) {
    const count = reader.u32()
    if (count <= 0 || count > MAX_RANGES) return null
    for (let index = 0; index < count; index += 1) {
      reader.u32() // FRTSqref flags
      const rangeCount = reader.i32()
      if (rangeCount < -1 || rangeCount > MAX_RANGES) return null
      if (rangeCount > 0) {
        if (rangeCount > Math.floor(reader.remaining / 16)) return null
        for (let range = 0; range < rangeCount; range += 1) {
          const r1 = reader.u32() + 1
          const r2 = reader.u32() + 1
          const c1 = reader.u32() + 1
          const c2 = reader.u32() + 1
          ranges.push({
            r1: Math.min(r1, r2),
            c1: Math.min(c1, c2),
            r2: Math.max(r1, r2),
            c2: Math.max(c1, c2),
          })
        }
      }
    }
  }
  const formulas: Uint8Array[] = []
  if ((flags & 0x04) !== 0) {
    const count = reader.u32()
    if (count <= 0 || count > 2) return null
    for (let index = 0; index < count; index += 1) {
      reader.u32() // FRTFormula flags
      const cce = reader.u32()
      const cb = reader.u32()
      if (cce <= 0 || cce > 16384 || cce > reader.remaining) return null
      const rgce = reader.bytes(cce).slice()
      if (cb > reader.remaining) return null
      reader.skip(cb)
      formulas.push(rgce)
    }
  }
  return { ranges, formulas }
}

function readIconSet14(data: Uint8Array): PendingRule['iconSet'] {
  const reader = new BinaryReader(data)
  reader.u32() // FRTBlank
  const set = reader.u32()
  const flags = reader.u16()
  const name = ICON_SET_NAMES[set]
  if (!name) return null
  return {
    name,
    showValue: (flags & 0x02) === 0,
    reverse: (flags & 0x04) !== 0,
    custom: (flags & 0x01) !== 0,
  }
}

function readCfIcon(data: Uint8Array): IconChoice | null {
  const reader = new BinaryReader(data)
  reader.u32() // FRTBlank
  const set = reader.u32()
  const index = reader.u32()
  if (set === 0xffffffff) return index === 0xffffffff ? { iconSet: 'NoIcons', index: 0 } : null
  const name = ICON_SET_NAMES[set]
  if (!name) return null
  const size = iconSetSize(name)
  if (size === null || index >= size) return null
  return { iconSet: name, index }
}

function readCfvo14(data: Uint8Array): RawStopValue | null {
  const reader = new BinaryReader(data)
  const header = readFrtHeader(reader)
  if (!header) return null
  const type = reader.u32()
  const numeric = reader.f64()
  reader.u32() // save GTE
  reader.u32() // GTE
  const cb = reader.u32()
  let formula: string | null = null
  if (cb > 0) {
    const rgce = header.formulas[0]
    if (!rgce || rgce.length !== cb) return null
    formula = formulaText(rgce, { row: 1, column: 1 })
    if (formula === null) return null
  }
  if (formula !== null) {
    if (type === 4) return { kind: 'formula', value: 0, formula, formulaKind: 'percent' }
    if (type === 5) return { kind: 'formula', value: 0, formula, formulaKind: 'percentile' }
    if (type === 1 || type === 7) return { kind: 'formula', value: 0, formula }
    return null
  }
  if (type === 2) return { kind: 'min', value: 0 }
  if (type === 3) return { kind: 'max', value: 0 }
  if (type === 8) return { kind: 'autoMin', value: 0 }
  if (type === 9) return { kind: 'autoMax', value: 0 }
  if (!Number.isFinite(numeric)) return null
  if (type === 1) return { kind: 'num', value: numeric }
  if (type === 4) return { kind: 'percent', value: numeric / 100 }
  if (type === 5) return { kind: 'percentile', value: numeric / 100 }
  return null
}

function readParsedFormula(reader: BinaryReader): Uint8Array | null {
  const cce = reader.u32()
  if (cce <= 0 || cce > 16384 || cce > reader.remaining) return null
  const rgce = reader.bytes(cce)
  const cb = reader.u32()
  if (cb > reader.remaining) return null
  reader.skip(cb)
  return rgce
}

function readCfvo(data: Uint8Array): RawStopValue | null {
  const reader = new BinaryReader(data)
  const type = reader.u32()
  const numeric = reader.f64()
  reader.u32() // save GTE
  reader.u32() // GTE
  const cb = reader.u32()
  let formula: string | null = null
  if (cb > 0) {
    const rgce = readParsedFormula(reader)
    if (!rgce) return null
    formula = formulaText(rgce, { row: 1, column: 1 })
    if (formula === null) return null
  }

  if (formula !== null && (type === 1 || type === 4 || type === 5 || type === 7)) {
    return { kind: 'formula', value: 0, formula }
  }
  if (type === 1) return { kind: 'num', value: numeric }
  if (type === 2) return { kind: 'min', value: 0 }
  if (type === 3) return { kind: 'max', value: 0 }
  if (type === 8) return { kind: 'autoMin', value: 0 }
  if (type === 9) return { kind: 'autoMax', value: 0 }
  if (type === 4) return { kind: 'percent', value: numeric / 100 }
  if (type === 5) return { kind: 'percentile', value: numeric / 100 }
  return null
}

function readComparison(
  param: number,
  formula1: Uint8Array | null,
  formula2: Uint8Array | null,
  anchor: Anchor,
): RawRule['test'] | null {
  const operator = OPERATORS[param]
  if (!operator || !formula1) return null
  const first = readOperand(formula1, anchor)
  if (first === null) return null
  const reference = typeof first === 'object' ? first : undefined
  const test: Extract<RawRule['test'], { kind: 'compare' }> = {
    kind: 'compare',
    operator,
    value: typeof first === 'object' ? 0 : first,
  }
  if (reference) test.reference = reference
  if (formula2) {
    const second = readOperand(formula2, anchor)
    if (typeof second === 'number') test.second = second
  }
  return test
}

function readText(param: number, text: string): RawRule['test'] | null {
  if (!text) return null
  if (param === 0) return { kind: 'text', mode: 'contains', text }
  if (param === 1) return { kind: 'text', mode: 'notContains', text }
  if (param === 2) return { kind: 'text', mode: 'beginsWith', text }
  if (param === 3) return { kind: 'text', mode: 'endsWith', text }
  return null
}

function readRank(param: number, flags: number): RawRule['test'] | null {
  const percent = (flags & 0x10) !== 0
  const count = Math.floor(param)
  if (count <= 0 || (percent ? count > 100 : count > 1000)) return null
  return {
    kind: 'rank',
    mode: (flags & 0x08) !== 0 ? 'bottom' : 'top',
    count,
    percent,
  }
}

function readBinaryFormula(rgce: Uint8Array | null, anchor: Anchor): FormulaExpression | null {
  if (!rgce || rgce.length === 0) return null
  const view = new DataView(rgce.buffer, rgce.byteOffset, rgce.byteLength)
  const stack: FormulaExpression[] = []
  let at = 0
  try {
    while (at < rgce.length) {
      const token = rgce[at]!
      const operator = FORMULA_BINARY_OPERATORS[token]
      if (operator) {
        if (stack.length < 2) return null
        const right = stack.pop()!
        const left = stack.pop()!
        stack.push({ kind: 'binary', operator, left, right })
        at += 1
        continue
      }
      if (token === 0x12 || token === 0x13 || token === 0x14) {
        if (stack.length < 1) return null
        const value = stack.pop()!
        const unary = token === 0x12 ? '+' : token === 0x13 ? '-' : '%'
        stack.push({ kind: 'unary', operator: unary, value })
        at += 1
        continue
      }
      if (token === 0x15) {
        at += 1
        continue
      }
      if (token === 0x17) {
        if (at + 3 > rgce.length) return null
        const count = view.getUint16(at + 1, true)
        if (at + 3 + count * 2 > rgce.length) return null
        const value = new TextDecoder('utf-16le', { fatal: false }).decode(
          rgce.subarray(at + 3, at + 3 + count * 2),
        )
        stack.push({ kind: 'string', value })
        at += 3 + count * 2
        continue
      }
      if (token === 0x19) {
        if (at + 2 > rgce.length) return null
        const attr = rgce[at + 1]!
        if (attr === 0x10) return null
        if (![0x01, 0x02, 0x08, 0x20, 0x21, 0x40, 0x41, 0x80].includes(attr)) return null
        if (at + 4 > rgce.length) return null
        at += 4
        continue
      }
      if (token === 0x1d) {
        if (at + 2 > rgce.length) return null
        stack.push({ kind: 'boolean', value: rgce[at + 1] !== 0 })
        at += 2
        continue
      }
      if (token === 0x1e) {
        if (at + 3 > rgce.length) return null
        stack.push({ kind: 'number', value: view.getUint16(at + 1, true) })
        at += 3
        continue
      }
      if (token === 0x1f) {
        if (at + 9 > rgce.length) return null
        stack.push({ kind: 'number', value: view.getFloat64(at + 1, true) })
        at += 9
        continue
      }
      if ([0x24, 0x44, 0x64, 0x2c, 0x4c, 0x6c].includes(token)) {
        const parsed = readReference(rgce, at, anchor)
        if (!parsed) return null
        stack.push({
          kind: 'reference',
          reference: {
            row: parsed.reference.row,
            column: parsed.reference.column,
            rowAbsolute: parsed.reference.rowAbsolute === true,
            columnAbsolute: parsed.reference.columnAbsolute === true,
          },
        })
        at = parsed.next
        continue
      }
      if ([0x22, 0x42, 0x62].includes(token)) {
        if (at + 4 > rgce.length) return null
        const argc = rgce[at + 1]!
        const id = view.getUint16(at + 2, true)
        if (stack.length < argc) return null
        const name = FORMULA_FUNCTION_IDS[id]
        if (!name) return null
        const args = stack.splice(stack.length - argc, argc)
        stack.push({ kind: 'call', name, args })
        at += 4
        continue
      }
      if ([0x21, 0x41, 0x61].includes(token)) {
        if (at + 3 > rgce.length) return null
        const id = view.getUint16(at + 1, true)
        const name = FORMULA_FUNCTION_IDS[id]
        if (!name) return null
        const argc = FORMULA_FIXED_ARGS[name]
        if (argc === undefined || stack.length < argc) return null
        const args = stack.splice(stack.length - argc, argc)
        stack.push({ kind: 'call', name, args })
        at += 3
        continue
      }
      return null
    }
  } catch {
    return null
  }
  return stack.length === 1 ? stack[0]! : null
}

function readExpressionRule(param: number, template: number): RawRule['test'] | null {
  if (template === 0x19) return { kind: 'average', mode: 'above', stdDev: Math.min(3, Math.max(0, param)) }
  if (template === 0x1a) return { kind: 'average', mode: 'below', stdDev: Math.min(3, Math.max(0, param)) }
  if (template === 0x1d) return { kind: 'average', mode: 'equalAbove', stdDev: Math.min(3, Math.max(0, param)) }
  if (template === 0x1e) return { kind: 'average', mode: 'equalBelow', stdDev: Math.min(3, Math.max(0, param)) }
  if (template === 0x07) return { kind: 'duplicate', unique: true }
  if (template === 0x1b) return { kind: 'duplicate', unique: false }
  if (template === 0x09) return { kind: 'blank', errors: false, negate: false }
  if (template === 0x0a) return { kind: 'blank', errors: false, negate: true }
  if (template === 0x0b) return { kind: 'blank', errors: true, negate: false }
  if (template === 0x0c) return { kind: 'blank', errors: true, negate: true }
  return null
}

function readOperand(rgce: Uint8Array, anchor: Anchor): number | string | ConditionalCellReference | null {
  if (rgce.length === 0) return null
  const token = readToken(rgce, 0, anchor)
  if (!token || token.next !== rgce.length) return null
  return token.operand
}

function formulaText(rgce: Uint8Array, anchor: Anchor): string | null {
  const view = new DataView(rgce.buffer, rgce.byteOffset, rgce.byteLength)
  const stack: string[] = []
  let at = 0
  while (at < rgce.length) {
    const token = rgce[at]!
    const operator = FORMULA_BINARY_OPERATORS[token]
    if (operator) {
      if (stack.length < 2) return null
      const right = stack.pop()!
      const left = stack.pop()!
      stack.push(`(${left}${operator}${right})`)
      at += 1
      continue
    }
    if (token === 0x12 || token === 0x13 || token === 0x14) {
      if (stack.length < 1) return null
      const value = stack.pop()!
      const unary = token === 0x12 ? '+' : token === 0x13 ? '-' : '%'
      stack.push(unary === '%' ? `(${value}%)` : `(${unary}${value})`)
      at += 1
      continue
    }
    if (token === 0x15) {
      if (stack.length < 1) return null
      stack[stack.length - 1] = `(${stack[stack.length - 1]})`
      at += 1
      continue
    }
    if ([0x21, 0x41, 0x61].includes(token)) {
      if (at + 3 > rgce.length) return null
      const id = view.getUint16(at + 1, true)
      const name = FORMULA_FUNCTION_IDS[id] ?? BIFF_THRESHOLD_FUNCTION_IDS[id]
      const argc = name ? FORMULA_FIXED_ARGS[name] : undefined
      if (!name || argc === undefined || stack.length < argc) return null
      const args = stack.splice(stack.length - argc, argc)
      stack.push(`${name}(${args.join(',')})`)
      at += 3
      continue
    }
    if ([0x22, 0x42, 0x62].includes(token)) {
      if (at + 4 > rgce.length) return null
      const argc = rgce[at + 1]!
      const id = view.getUint16(at + 2, true)
      const name = FORMULA_FUNCTION_IDS[id] ?? BIFF_THRESHOLD_FUNCTION_IDS[id]
      if (!name || stack.length < argc) return null
      const args = stack.splice(stack.length - argc, argc)
      stack.push(`${name}(${args.join(',')})`)
      at += 4
      continue
    }
    if ([0x25, 0x45, 0x65].includes(token)) {
      if (at + 13 > rgce.length) return null
      const rowFirst = view.getUint32(at + 1, true)
      const rowLast = view.getUint32(at + 5, true)
      const colFirstBits = view.getUint16(at + 9, true)
      const colLastBits = view.getUint16(at + 11, true)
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
      at += 13
      continue
    }
    const operand = readToken(rgce, at, anchor)
    if (!operand || operand.next <= at) return null
    stack.push(operand.text)
    at = operand.next
  }
  return stack.length === 1 ? stack[0]! : null
}

function readToken(rgce: Uint8Array, at: number, anchor: Anchor): TokenValue | null {
  const token = rgce[at]
  if (token === undefined) return null
  if (token === 0x1e) {
    if (at + 3 > rgce.length) return null
    const value = (rgce[at + 1] ?? 0) | ((rgce[at + 2] ?? 0) << 8)
    return { operand: value, text: String(value), next: at + 3 }
  }
  if (token === 0x1f) {
    if (at + 9 > rgce.length) return null
    const view = new DataView(rgce.buffer, rgce.byteOffset, rgce.byteLength)
    const value = view.getFloat64(at + 1, true)
    return { operand: value, text: String(value), next: at + 9 }
  }
  if (token === 0x17) {
    if (at + 3 > rgce.length) return null
    const length = (rgce[at + 1] ?? 0) | ((rgce[at + 2] ?? 0) << 8)
    if (at + 3 + length * 2 > rgce.length) return null
    const text = new TextDecoder('utf-16le', { fatal: false }).decode(
      rgce.subarray(at + 3, at + 3 + length * 2),
    )
    return { operand: text, text: `"${text.replace(/"/g, '""')}"`, next: at + 3 + length * 2 }
  }
  const reference = readReference(rgce, at, anchor)
  if (!reference) return null
  return {
    operand: reference.reference,
    text: referenceText(reference.reference),
    next: reference.next,
  }
}

function readReference(
  rgce: Uint8Array,
  at: number,
  anchor: Anchor,
): { reference: ConditionalCellReference; next: number } | null {
  if (at + 7 > rgce.length) return null
  const token = rgce[at]!
  const low = token & 0x1f
  const relative = token !== 0x0c && low === 0x0c
  const direct = token !== 0x04 && low === 0x04
  if (!relative && !direct) return null

  const view = new DataView(rgce.buffer, rgce.byteOffset, rgce.byteLength)
  const rawRow = view.getUint32(at + 1, true)
  const columnBits = view.getUint16(at + 5, true)
  const rawColumn = columnBits & 0x3fff
  const colRelative = (columnBits & 0x4000) !== 0
  const rowRelative = (columnBits & 0x8000) !== 0

  let row = rawRow + 1
  let column = rawColumn + 1
  if (relative) {
    if (rowRelative) {
      let offset = rawRow
      while (offset > 0x7ffff) offset -= 0x100000
      row = Math.max(1, anchor.row + offset)
    }
    if (colRelative) {
      let offset = rawColumn
      while (offset > 0x1fff) offset -= 0x4000
      column = Math.max(1, anchor.column + offset)
    }
  }

  return {
    reference: {
      sheet: null,
      row,
      column,
      rowAbsolute: !rowRelative,
      columnAbsolute: !colRelative,
    },
    next: at + 7,
  }
}

function referenceText(reference: ConditionalCellReference): string {
  return `${reference.columnAbsolute ? '$' : ''}${columnName(reference.column)}${reference.rowAbsolute ? '$' : ''}${reference.row}`
}

function columnName(column: number): string {
  let value = Math.max(1, column)
  let name = ''
  while (value > 0) {
    const remainder = (value - 1) % 26
    name = String.fromCharCode(65 + remainder) + name
    value = Math.floor((value - 1) / 26)
  }
  return name
}

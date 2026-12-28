/**
 * An Excel number format code into the string a cell shows.
 *
 * This is a deliberate subset. Anything it does not understand returns null, and
 * the caller shows the value the file stores: a wrong-looking number is better
 * than a blank cell, and a blank cell is what a thrown error would produce.
 *
 * Supported: up to four `;` sections, conditional comparisons, `0` `#` `?`,
 * `.` `,` `%`, quoted and escaped literals, currency symbols, `@`, dates and
 * times, scientific notation, fractions, and accounting fill tokens tracked for
 * layout.
 */

export type FormatContext = { date1904: boolean }

export type FormattedCell = {
  display: string
  /** For an accounting format with a fill token, the text on each side of the fill. */
  accounting?: { left: string; right: string }
  /** Colour the format section names for the displayed text. */
  color?: string
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const BUILTIN_FORMATS: Record<number, string> = {
  0: '',
  1: '0',
  2: '0.00',
  3: '#,##0',
  4: '#,##0.00',
  9: '0%',
  10: '0.00%',
  11: '0.00E+00',
  12: '# ?/?',
  13: '# ??/??',
  14: 'm/d/yyyy',
  15: 'd-mmm-yy',
  16: 'd-mmm',
  17: 'mmm-yy',
  18: 'h:mm AM/PM',
  19: 'h:mm:ss AM/PM',
  20: 'h:mm',
  21: 'h:mm:ss',
  22: 'm/d/yy h:mm',
  37: '#,##0 ;(#,##0)',
  38: '#,##0 ;[Red](#,##0)',
  39: '#,##0.00;(#,##0.00)',
  40: '#,##0.00;[Red](#,##0.00)',
  45: 'mm:ss',
  46: '[h]:mm:ss',
  47: 'mmss.0',
  48: '##0.0E+0',
  49: '@',
}

/** The format code Excel assigns to a built-in format index. */
export function builtinFormat(id: number): string {
  return BUILTIN_FORMATS[id] ?? ''
}

export function formatValue(
  value: string | number | boolean,
  code: string | undefined,
  context: FormatContext,
): string | null {
  return formatCell(value, code, context)?.display ?? null
}

export function formatCell(
  value: string | number | boolean,
  code: string | undefined,
  context: FormatContext,
): FormattedCell | null {
  if (typeof value === 'boolean') return { display: value ? 'TRUE' : 'FALSE' }
  if (typeof value === 'number' && !Number.isFinite(value)) return { display: String(value) }
  if (!code || code.trim() === '' || code.trim().toLowerCase() === 'general') {
    return { display: typeof value === 'string' ? value : general(value) }
  }

  const sections = splitSections(code)
  const conditions = sections.map(conditionOf)
  if (conditions.includes('invalid')) return null
  const colors = sections.map(formatColorOf)
  const prepared = sections.map(stripBrackets)
  if (typeof value === 'string') {
    const text = formatText(value, prepared)
    return colors[3] ? { display: text, color: colors[3] } : { display: text }
  }

  const conditional = conditions.slice(0, 3).some((condition) => condition !== null)
  if (conditional) {
    const chosenIndex = pickConditionalIndex(conditions.slice(0, 3), value)
    if (chosenIndex === null) return { display: general(value) }
    const chosen = { section: prepared[chosenIndex]!, own: true }
    const formatted = formatNumber(value, chosen.section, context, chosen.own)
    return withColor(formatted, colors[chosenIndex])
  }

  const index = pickIndex(prepared, value)
  const chosen = { section: prepared[index]!, own: index === 1 && value < 0 && prepared.length > 1 }
  return withColor(formatNumber(value, chosen.section, context, chosen.own), colors[index])
}

function withColor(formatted: FormattedCell | null, color: string | undefined): FormattedCell | null {
  if (!formatted || !color) return formatted
  return { ...formatted, color }
}

const FORMAT_COLORS: Record<string, string> = {
  red: 'rgb(255, 0, 0)', blue: 'rgb(0, 0, 255)', green: 'rgb(0, 128, 0)',
  white: 'rgb(255, 255, 255)', black: 'rgb(0, 0, 0)', yellow: 'rgb(255, 255, 0)',
  magenta: 'rgb(255, 0, 255)', cyan: 'rgb(0, 255, 255)',
}
const COLOR_INDEX_BASE = [
  'rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(255, 0, 0)', 'rgb(0, 255, 0)', 'rgb(0, 0, 255)',
  'rgb(255, 255, 0)', 'rgb(255, 0, 255)', 'rgb(0, 255, 255)', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)',
  'rgb(255, 0, 0)', 'rgb(0, 255, 0)', 'rgb(0, 0, 255)', 'rgb(255, 255, 0)', 'rgb(255, 0, 255)',
  'rgb(0, 255, 255)', 'rgb(128, 0, 0)', 'rgb(0, 128, 0)', 'rgb(0, 0, 128)', 'rgb(128, 128, 0)',
  'rgb(128, 0, 128)', 'rgb(0, 128, 128)', 'rgb(192, 192, 192)', 'rgb(128, 128, 128)',
  'rgb(153, 153, 255)', 'rgb(153, 51, 102)', 'rgb(255, 255, 204)', 'rgb(204, 255, 255)',
  'rgb(102, 0, 102)', 'rgb(255, 128, 128)', 'rgb(0, 102, 204)', 'rgb(204, 204, 255)',
  'rgb(0, 0, 128)', 'rgb(255, 0, 255)', 'rgb(255, 255, 0)', 'rgb(0, 255, 255)',
  'rgb(128, 0, 128)', 'rgb(128, 0, 0)', 'rgb(0, 128, 128)', 'rgb(0, 0, 255)',
  'rgb(0, 204, 255)', 'rgb(204, 255, 255)', 'rgb(204, 255, 204)', 'rgb(255, 255, 153)',
  'rgb(153, 204, 255)', 'rgb(255, 153, 204)', 'rgb(204, 153, 255)', 'rgb(255, 204, 153)',
  'rgb(51, 102, 255)', 'rgb(51, 204, 204)', 'rgb(153, 204, 0)', 'rgb(255, 204, 0)',
  'rgb(255, 153, 0)', 'rgb(255, 102, 0)', 'rgb(102, 102, 153)', 'rgb(150, 150, 150)',
  'rgb(0, 51, 102)', 'rgb(51, 153, 102)', 'rgb(0, 51, 0)', 'rgb(51, 51, 0)',
  'rgb(153, 51, 0)', 'rgb(153, 51, 102)', 'rgb(51, 51, 153)', 'rgb(51, 51, 51)',
]

/** A colour bracket in a format section, or null when it names no known colour. */
function formatColorOf(section: string): string | undefined {
  for (const match of section.matchAll(/\[([^\]]*)\]/g)) {
    const inner = (match[1] ?? '').trim()
    const named = FORMAT_COLORS[inner.toLowerCase()]
    if (named) return named
    const indexed = /^color(\d+)$/i.exec(inner)
    if (indexed) {
      const number = Number(indexed[1])
      if (Number.isInteger(number) && number >= 1 && number <= 63) return COLOR_INDEX_BASE[number]
    }
  }
  return undefined
}

function pickConditionalIndex(
  conditions: (FormatCondition | null | 'invalid')[],
  value: number,
): number | null {
  const count = Math.min(3, conditions.length)
  for (let index = 0; index < count; index += 1) {
    const condition = conditions[index]
    if (condition === 'invalid') return null
    if (!condition) return index
    if (conditionMatches(condition, value)) return index
  }
  return null
}

function pickIndex(sections: string[], value: number): number {
  if (sections.length === 1) return 0
  if (value > 0) return 0
  if (value < 0) return sections[1] !== undefined ? 1 : 0
  return sections[2] !== undefined ? 2 : 0
}

type ConditionOperator = '<' | '<=' | '>' | '>=' | '=' | '<>'
type FormatCondition = { operator: ConditionOperator; operand: number }

function conditionOf(section: string): FormatCondition | null | 'invalid' {
  let condition: FormatCondition | null = null
  for (const match of section.matchAll(/\[([^\]]*)\]/g)) {
    const inner = (match[1] ?? '').trim()
    if (!/[<>=]/.test(inner)) continue
    const parsed = /^(<=|>=|<>|=|<|>)\s*(.+)$/.exec(inner)
    if (!parsed) return 'invalid'
    const operandText = parsed[2]!.trim()
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(operandText)) return 'invalid'
    const operand = Number(operandText)
    if (!Number.isFinite(operand) || condition) return 'invalid'
    condition = { operator: parsed[1] as ConditionOperator, operand }
  }
  return condition
}

function conditionMatches(condition: FormatCondition, value: number): boolean {
  switch (condition.operator) {
    case '<':
      return value < condition.operand
    case '<=':
      return value <= condition.operand
    case '>':
      return value > condition.operand
    case '>=':
      return value >= condition.operand
    case '=':
      return value === condition.operand
    case '<>':
      return value !== condition.operand
  }
}

function formatText(value: string, sections: string[]): string {
  const section = sections[3]
  if (!section || !section.includes('@')) return value
  return section.replace(/@/g, value)
}

function formatNumber(
  value: number,
  rawSection: string,
  context: FormatContext,
  ownSection = false,
): FormattedCell | null {
  const section = unescapeLiterals(rawSection)
  if (isDateSection(section)) {
    const date = formatDate(value, section, context)
    return date === null ? null : { display: date }
  }

  // The minus belongs to the formatter only when the file did not write a section
  // of its own for negatives.
  const negative = value < 0 && !ownSection
  const magnitude = Math.abs(value)

  if (/[eE][+-]/.test(section)) {
    const scientific = formatScientific(magnitude, section, negative)
    return scientific === null ? null : { display: scientific }
  }

  if (section.includes('/')) {
    const fraction = formatFraction(magnitude, section, negative)
    return fraction === null ? null : { display: fraction }
  }

  return formatPlain(magnitude, section, negative)
}

/** `0.00E+00`: a mantissa, then an exponent with a sign and a minimum width. */
function formatScientific(value: number, section: string, negative: boolean): string | null {
  const at = section.search(/[eE][+-]/)
  const mantissa = section.slice(0, at)
  const exponent = section.slice(at + 1)
  if (!/[0#?]/.test(mantissa)) return null

  const point = mantissa.indexOf('.')
  const decimals = point === -1 ? 0 : mantissa.slice(point + 1).replace(/[^0#?]/g, '').length
  const width = (exponent.match(/0/g) ?? []).length || 2

  let power = value === 0 ? 0 : Math.floor(Math.log10(value))
  let head = value === 0 ? 0 : value / 10 ** power
  if (Number(head.toFixed(decimals)) >= 10) {
    head /= 10
    power += 1
  }

  const sign = negative ? '-' : ''
  return `${sign}${head.toFixed(decimals)}E${power < 0 ? '-' : '+'}${String(Math.abs(power)).padStart(width, '0')}`
}

/* --------------------------------------------------------------- fractions */

const FRACTION_PLACEHOLDERS = '0#?'

function formatFraction(value: number, section: string, negative: boolean): string | null {
  const slash = section.indexOf('/')
  if (slash === -1 || section.indexOf('/', slash + 1) !== -1) return null

  let numeratorStart = slash
  while (numeratorStart > 0 && FRACTION_PLACEHOLDERS.includes(section[numeratorStart - 1]!)) {
    numeratorStart -= 1
  }
  const numeratorPattern = section.slice(numeratorStart, slash)
  if (numeratorPattern === '') return null

  let denominatorEnd = slash + 1
  let fixed = false
  if (denominatorEnd < section.length && /\d/.test(section[denominatorEnd]!)) {
    fixed = true
    while (denominatorEnd < section.length && /\d/.test(section[denominatorEnd]!)) {
      denominatorEnd += 1
    }
  } else {
    while (
      denominatorEnd < section.length &&
      FRACTION_PLACEHOLDERS.includes(section[denominatorEnd]!)
    ) {
      denominatorEnd += 1
    }
  }
  const denominatorPattern = section.slice(slash + 1, denominatorEnd)
  if (denominatorPattern === '') return null

  let cursor = numeratorStart
  while (cursor > 0 && section[cursor - 1] === ' ') cursor -= 1
  let wholePattern: string | null = null
  let prefixEnd = numeratorStart
  if (cursor < numeratorStart) {
    let wholeStart = cursor
    while (wholeStart > 0 && FRACTION_PLACEHOLDERS.includes(section[wholeStart - 1]!)) {
      wholeStart -= 1
    }
    if (wholeStart < cursor) {
      wholePattern = section.slice(wholeStart, cursor)
      prefixEnd = wholeStart
    }
  }

  const prefix = section.slice(0, prefixEnd)
  const suffix = section.slice(denominatorEnd)
  if (/[0#?/%]/.test(prefix) || /[0#?/%]/.test(suffix)) return null

  const minus = negative && !prefix.includes('-') ? '-' : ''
  const head = stripNumberSyntax(prefix)
  const tail = stripNumberSyntax(suffix)

  let denominator: number
  let numerator: number

  if (wholePattern !== null) {
    let whole = Math.floor(value)
    const remainder = value - whole
    if (fixed) {
      denominator = Number(denominatorPattern)
      if (!Number.isInteger(denominator) || denominator <= 0) return null
      numerator = Math.round(remainder * denominator)
    } else {
      const maxDenominator = 10 ** denominatorPattern.length - 1
      const best = bestFraction(remainder, maxDenominator)
      numerator = best.numerator
      denominator = best.denominator
    }
    if (numerator >= denominator) {
      whole += 1
      numerator = 0
    }
    if (numerator === 0) {
      if (whole === 0 && !wholePattern.includes('0')) return `${minus}${head}0${tail}`
      return `${minus}${head}${whole}${tail}`
    }
    const fraction = `${numerator}/${denominator}`
    if (whole === 0 && !wholePattern.includes('0')) {
      return `${minus}${head}${fraction}${tail}`
    }
    return `${minus}${head}${whole} ${fraction}${tail}`
  }

  if (fixed) {
    denominator = Number(denominatorPattern)
    if (!Number.isInteger(denominator) || denominator <= 0) return null
    numerator = Math.round(value * denominator)
  } else {
    const maxDenominator = 10 ** denominatorPattern.length - 1
    const best = bestFraction(value, maxDenominator)
    numerator = best.numerator
    denominator = best.denominator
  }
  return `${minus}${head}${numerator}/${denominator}${tail}`
}

function bestFraction(value: number, maxDenominator: number): {
  numerator: number
  denominator: number
} {
  let numerator = Math.round(value)
  let denominator = 1
  let error = Math.abs(value - numerator)
  for (let trial = 2; trial <= maxDenominator; trial += 1) {
    const candidate = Math.round(value * trial)
    const distance = Math.abs(value - candidate / trial)
    if (distance < error - 1e-12) {
      numerator = candidate
      denominator = trial
      error = distance
    }
  }
  return { numerator, denominator }
}

/* ------------------------------------------------------------------ numbers */

function formatPlain(value: number, section: string, negative: boolean): FormattedCell | null {
  let integer = ''
  let decimal = ''
  let seenPoint = false
  let percent = 0
  let scale = 0
  let grouping = false

  let index = 0
  while (index < section.length) {
    const character = section[index]

    if (character === '_' || character === '*') {
      index += 2
      continue
    }
    if (character === '%') {
      percent += 1
      index += 1
      continue
    }
    if (character === '0' || character === '#' || character === '?') {
      if (seenPoint) decimal += character
      else integer += character
      index += 1
      continue
    }
    if (character === '.') {
      if (integer === '' && !seenPoint) return null
      seenPoint = true
      index += 1
      continue
    }
    if (character === ',') {
      if (/^[0#?]/.test(section.slice(index + 1))) grouping = true
      else scale += 1
      index += 1
      continue
    }

    index += 1
  }

  if (integer === '' && decimal === '') return null

  const scaled = (value * 100 ** percent) / 1000 ** scale
  const decimals = decimal.length
  const minimumInteger = (integer.match(/0/g) ?? []).length

  const [wholeText, fractionText = ''] = fixed(scaled, decimals).split('.')
  let whole = grouping ? group(wholeText) : wholeText
  if (whole.length < minimumInteger) whole = whole.padStart(minimumInteger, '0')

  // `#` and `?` mean "no digit, no zero", so trailing zeros the pattern does not
  // demand are dropped.
  const keep = decimal.replace(/[^0]/g, '').length
  let fraction = fractionText.slice(0, decimals)
  while (fraction.length > keep && fraction.endsWith('0')) fraction = fraction.slice(0, -1)

  const body = fraction.length > 0 ? `${whole}.${fraction}` : whole
  const { prefix, suffix } = sides(section)
  const sign = negative && !prefix.includes('-') ? '-' : ''
  const tail = `${stripNumberSyntax(suffix)}${'%'.repeat(percent)}`
  const display = `${sign}${stripNumberSyntax(prefix)}${body}${tail}`
  const fill = prefix.indexOf('*')
  if (fill === -1) return { display }

  return {
    display,
    accounting: {
      left: `${sign}${stripNumberSyntax(prefix.slice(0, fill))}`,
      right: `${stripNumberSyntax(prefix.slice(fill + 2))}${body}${tail}`,
    },
  }
}

/**
 * A spreadsheet keeps fifteen significant digits of a number and rounds the rest half away
 * from zero. JavaScript's toFixed rounds the binary double instead, which turns a stored
 * 1.1499999999999999 or 0.95 down where a spreadsheet rounds it up.
 */
function fixed(value: number, decimals: number): string {
  const precise = Number(value.toPrecision(15))
  const shifted = Number(`${precise}e${decimals}`)
  if (!Number.isSafeInteger(Math.round(shifted))) return value.toFixed(decimals)

  const digits = String(Math.round(shifted)).padStart(decimals + 1, '0')
  const whole = digits.slice(0, digits.length - decimals) || '0'
  const fraction = decimals > 0 ? digits.slice(digits.length - decimals) : ''
  return fraction ? `${whole}.${fraction}` : whole
}

/** The literal text on each side of the digit placeholders. */
function sides(section: string): { prefix: string; suffix: string } {
  const first = section.search(/[0#?]/)
  if (first === -1) return { prefix: '', suffix: '' }

  const last = Math.max(
    section.lastIndexOf('0'),
    section.lastIndexOf('#'),
    section.lastIndexOf('?'),
  )

  return { prefix: section.slice(0, first), suffix: section.slice(last + 1) }
}

function stripNumberSyntax(text: string): string {
  return (
    text
      // `_(` reserves the width of a character, which is one space; `*x` fills the rest of
      // the column, which a text renderer has no column to do, so it draws nothing.
      .replace(/_.?/g, ' ')
      .replace(/\*.?/g, '')
      .replace(/[0#?.,%]/g, '')
      .replace(/\[.*?\]/g, '')
  )
}

function group(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function general(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value)
  return String(Number(value.toPrecision(11)))
}

/* -------------------------------------------------------------------- dates */

const DATE_TOKEN = /^[ymdhs]/i

function isDateSection(section: string): boolean {
  let index = 0
  while (index < section.length) {
    const character = section[index]
    if (character === '"') {
      index = skipLiteral(section, index)
      continue
    }
    if (character === '\\') {
      index += 2
      continue
    }
    if (/^am\/pm$/i.test(section.slice(index, index + 5))) return true
    if (DATE_TOKEN.test(character)) {
      const lower = character.toLowerCase()
      if ('ymdhs'.includes(lower)) return true
    }
    index += 1
  }
  return false
}

function formatDate(value: number, section: string, context: FormatContext): string | null {
  const parts = serialToDate(value, context.date1904)
  const elapsed = Math.abs(value)
  const upper = section.toUpperCase()
  const twelveHour = upper.includes('AM/PM') || upper.includes('A/P')
  const hours = twelveHour ? parts.hours % 12 || 12 : parts.hours

  let out = ''
  let index = 0
  let previous = ''

  while (index < section.length) {
    const character = section[index]

    if (character === '"') {
      const end = section.indexOf('"', index + 1)
      const stop = end === -1 ? section.length : end
      out += section.slice(index + 1, stop)
      index = stop + 1
      continue
    }
    if (character === '\\') {
      out += section[index + 1] ?? ''
      index += 2
      continue
    }
    if (character === '[') {
      const end = section.indexOf(']', index + 1)
      if (end !== -1) {
        const token = section.slice(index + 1, end).toLowerCase()
        if (/^[hms]+$/.test(token)) {
          const total =
            token[0] === 'h'
              ? Math.floor(elapsed * 24 + 1e-7)
              : token[0] === 'm'
                ? Math.floor(elapsed * 1440 + 1e-7)
                : Math.round(elapsed * 86400)
          out += String(total).padStart(token.length, '0')
          previous = token[0]
          index = end + 1
          continue
        }
      }
    }
    if (/^am\/pm$/i.test(section.slice(index, index + 5))) {
      out += parts.hours < 12 ? 'AM' : 'PM'
      index += 5
      previous = 'ampm'
      continue
    }
    if (/^a\/p$/i.test(section.slice(index, index + 3))) {
      out += parts.hours < 12 ? 'A' : 'P'
      index += 3
      previous = 'ampm'
      continue
    }

    const letter = character.toLowerCase()
    const run = countRun(section, index, character)

    if (letter === 'y') {
      out += run <= 2 ? pad(parts.year % 100) : String(parts.year)
    } else if (letter === 'm') {
      const nextIsSeconds = nextToken(section, index + run) === 's'
      if (previous === 'h' || nextIsSeconds) out += run === 1 ? String(parts.minutes) : pad(parts.minutes)
      else if (run >= 4) out += MONTHS[parts.month - 1]
      else if (run === 3) out += MONTHS[parts.month - 1].slice(0, 3)
      else out += run === 2 ? pad(parts.month) : String(parts.month)
    } else if (letter === 'd') {
      if (run >= 4) out += DAYS[parts.weekday]
      else if (run === 3) out += DAYS[parts.weekday].slice(0, 3)
      else out += run === 2 ? pad(parts.day) : String(parts.day)
    } else if (letter === 'h') {
      out += run === 2 ? pad(hours) : String(hours)
    } else if (letter === 's') {
      out += run === 2 ? pad(parts.seconds) : String(parts.seconds)
    } else {
      out += character
      index += 1
      continue
    }

    previous = letter
    index += run
  }

  return out
}

function countRun(text: string, start: number, character: string): number {
  let length = 0
  while (text[start + length] === character) length += 1
  return length
}

function nextToken(section: string, index: number): string {
  for (let at = index; at < section.length; at += 1) {
    if (/[a-z]/i.test(section[at])) return section[at].toLowerCase()
  }
  return ''
}

export type DateParts = {
  year: number
  month: number
  day: number
  weekday: number
  hours: number
  minutes: number
  seconds: number
}

/**
 * A serial number into a calendar date. The 1900 system carries Excel's fake
 * 29 February 1900, so every serial below it needs one day added back.
 */
export function serialToDate(serial: number, date1904: boolean): DateParts {
  const dayMs = 86_400_000
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)

  const whole = Math.floor(serial)
  const fraction = serial - whole
  const extra = !date1904 && serial < 60 ? dayMs : 0
  const date = new Date(epoch + whole * dayMs + extra)

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    weekday: date.getUTCDay(),
    hours: Math.floor(fraction * 24),
    minutes: Math.floor((fraction * 1440) % 60),
    seconds: Math.round((fraction * 86400) % 60) % 60,
  }
}

/* ---------------------------------------------------------------- utilities */

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function splitSections(code: string): string[] {
  const sections: string[] = []
  let current = ''
  let quoted = false

  for (const character of code) {
    if (character === '"') quoted = !quoted
    if (character === ';' && !quoted) {
      sections.push(current)
      current = ''
      continue
    }
    current += character
  }
  sections.push(current)
  return sections
}

/** Drop `[Red]` and keep the symbol inside `[$€-407]`. */
function stripBrackets(section: string): string {
  return section.replace(/\[([^\]]*)\]/g, (_, inner: string) => {
    if (inner.startsWith('$')) return inner.slice(1).split('-')[0]
    if (/^[hms]+$/i.test(inner)) return `[${inner.toLowerCase()}]`
    return ''
  })
}

function unescapeLiterals(section: string): string {
  return section
    .replace(/"([^"]*)"/g, (_, inner: string) => inner)
    // A backslash escapes the character after it, so `\$` is a dollar sign and not
    // the token plus a literal backslash.
    .replace(/\\(.)/g, '$1')
}

function skipLiteral(section: string, index: number): number {
  const end = section.indexOf('"', index + 1)
  return end === -1 ? section.length : end + 1
}

import type { Cell } from './types'

export type FormulaReference = {
  row: number
  column: number
  rowAbsolute: boolean
  columnAbsolute: boolean
}

export type FormulaExpression =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'reference'; reference: FormulaReference }
  | { kind: 'range'; from: FormulaReference; to: FormulaReference }
  | { kind: 'unary'; operator: '+' | '-' | '%'; value: FormulaExpression }
  | {
      kind: 'binary'
      operator: '+' | '-' | '*' | '/' | '^' | '&' | '=' | '<>' | '<' | '<=' | '>' | '>='
      left: FormulaExpression
      right: FormulaExpression
    }
  | { kind: 'call'; name: string; args: FormulaExpression[] }

export type FormulaContext = {
  row: number
  column: number
  anchor: { row: number; column: number }
  cells: Map<string, Cell>
}

export const FORMULA_FUNCTIONS = new Set([
  'IF',
  'AND',
  'OR',
  'NOT',
  'ROW',
  'COLUMN',
  'MOD',
  'ISEVEN',
  'ISODD',
  'ISBLANK',
  'ISNUMBER',
  'ISTEXT',
  'ABS',
  'ROUND',
  'LEN',
  'LEFT',
  'RIGHT',
  'MID',
  'LOWER',
  'UPPER',
  'TRIM',
  'SEARCH',
  'SUBSTITUTE',
  'CHAR',
  'REGEXMATCH',
])

const THRESHOLD_FUNCTIONS = new Set([
  ...FORMULA_FUNCTIONS,
  'SUM',
  'AVERAGE',
  'MIN',
  'MAX',
  'COUNT',
])

/** Binary function ids used by colour-scale threshold formulas. */
export const BIFF_THRESHOLD_FUNCTION_IDS: Record<number, string> = {
  0x0000: 'COUNT',
  0x0004: 'SUM',
  0x0005: 'AVERAGE',
  0x0006: 'MIN',
  0x0007: 'MAX',
}

/** Built-in BIFF function ids shared by the binary workbook readers. */
export const BIFF_FUNCTION_IDS: Record<number, string> = {
  0x0001: 'IF',
  0x0008: 'ROW',
  0x0009: 'COLUMN',
  0x0018: 'ABS',
  0x001b: 'ROUND',
  0x001f: 'MID',
  0x0020: 'LEN',
  0x0024: 'AND',
  0x0025: 'OR',
  0x0026: 'NOT',
  0x0027: 'MOD',
  0x0070: 'LOWER',
  0x0071: 'UPPER',
  0x0073: 'LEFT',
  0x0074: 'RIGHT',
  0x0076: 'TRIM',
  0x007f: 'ISTEXT',
  0x0080: 'ISNUMBER',
  0x0081: 'ISBLANK',
  0x01a4: 'ISEVEN',
  0x01a5: 'ISODD',
}

/** Functions whose BIFF token carries the fixed argument count. */
export const BIFF_FUNCTION_FIXED_ARGS: Record<string, number> = {
  ABS: 1,
  ROUND: 2,
  MID: 3,
  LEN: 1,
  NOT: 1,
  MOD: 2,
  LOWER: 1,
  UPPER: 1,
  TRIM: 1,
  ISTEXT: 1,
  ISNUMBER: 1,
  ISBLANK: 1,
  ISEVEN: 1,
  ISODD: 1,
}

export const BIFF_BINARY_OPERATORS: Record<
  number,
  '+' | '-' | '*' | '/' | '^' | '&' | '<' | '<=' | '=' | '>=' | '>' | '<>'
> = {
  0x03: '+',
  0x04: '-',
  0x05: '*',
  0x06: '/',
  0x07: '^',
  0x08: '&',
  0x09: '<',
  0x0a: '<=',
  0x0b: '=',
  0x0c: '>=',
  0x0d: '>',
  0x0e: '<>',
}

const ERROR = Symbol('formula-error')
type Value = number | string | boolean | null
type Result = Value | typeof ERROR

/** Parses an XML spreadsheet formula into the expression tree shared by readers. */
export function parseFormula(text: string): FormulaExpression | null {
  return parseFormulaText(text, FORMULA_FUNCTIONS, false)
}

/** Parses a numeric colour-scale threshold formula, including ranges and aggregates. */
export function parseThresholdFormula(text: string): FormulaExpression | null {
  return parseFormulaText(text, THRESHOLD_FUNCTIONS, true)
}

function parseFormulaText(
  text: string,
  functions: Set<string>,
  allowRanges: boolean,
): FormulaExpression | null {
  if (text.length > 16_384) return null
  let at = 0
  let depth = 0
  const length = text.length
  const nested = <T,>(parse: () => T | null): T | null => {
    if (depth >= 64) return null
    depth += 1
    try {
      return parse()
    } finally {
      depth -= 1
    }
  }

  const skipSpaces = () => {
    while (at < length && /\s/.test(text[at]!)) at += 1
  }

  const peek = () => {
    skipSpaces()
    return text[at]
  }

  const parseString = (): FormulaExpression | null => {
    at += 1
    let value = ''
    while (at < length) {
      const character = text[at]!
      if (character === '"') {
        if (text[at + 1] === '"') {
          value += '"'
          at += 2
          continue
        }
        at += 1
        return { kind: 'string', value }
      }
      value += character
      at += 1
    }
    return null
  }

  const parsePrimary = (): FormulaExpression | null => {
    skipSpaces()
    if (at >= length) return null
    const character = text[at]!
    if (character === '"') return parseString()
    if (character === '(') {
      at += 1
      const inner = parseComparison()
      if (!inner || peek() !== ')') return null
      at += 1
      return inner
    }
    if (/[0-9.]/.test(character)) {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(text.slice(at))
      if (!match) return null
      const value = Number(match[0])
      if (!Number.isFinite(value)) return null
      at += match[0].length
      return { kind: 'number', value }
    }

    if (character === '$' || /[A-Za-z_]/.test(character)) {
      const rest = text.slice(at)
      const readReferenceToken = (): { reference: FormulaReference; length: number } | null => {
        const reference = /^(\$?)([A-Za-z]{1,3})(\$?)([0-9]+)/.exec(text.slice(at))
        if (!reference) return null
        const afterReference = text.slice(at)[reference[0].length]
        if (
          afterReference === '(' ||
          afterReference === '!' ||
          (afterReference && /[A-Za-z0-9_.]/.test(afterReference))
        ) {
          return null
        }
        const row = Number(reference[4])
        let column = 0
        for (const letter of reference[2]!.toUpperCase()) {
          column = column * 26 + (letter.charCodeAt(0) - 64)
        }
        if (row < 1 || row > 1_048_576 || column < 1 || column > 16_384) return null
        return {
          reference: {
            row,
            column,
            rowAbsolute: reference[3] === '$',
            columnAbsolute: reference[1] === '$',
          },
          length: reference[0].length,
        }
      }
      const first = readReferenceToken()
      if (first) {
        at += first.length
        if (allowRanges && text[at] === ':') {
          at += 1
          const second = readReferenceToken()
          if (!second) return null
          at += second.length
          return { kind: 'range', from: first.reference, to: second.reference }
        }
        return { kind: 'reference', reference: first.reference }
      }

      if (character === '$') return null
      const identifier = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest)
      if (!identifier) return null
      at += identifier[0].length
      const name = identifier[0].toUpperCase()
      if (peek() === '(') {
        if (!functions.has(name)) return null
        at += 1
        const args: FormulaExpression[] = []
        if (peek() === ')') {
          at += 1
        } else {
          for (;;) {
            const arg = parseComparison()
            if (!arg) return null
            args.push(arg)
            const next = peek()
            if (next === ',') {
              at += 1
              continue
            }
            if (next === ')') {
              at += 1
              break
            }
            return null
          }
        }
        return { kind: 'call', name, args }
      }
      if (name === 'TRUE') return { kind: 'boolean', value: true }
      if (name === 'FALSE') return { kind: 'boolean', value: false }
      return null
    }
    return null
  }

  const parsePostfix = (): FormulaExpression | null => {
    let value = parsePrimary()
    if (!value) return null
    for (;;) {
      skipSpaces()
      if (text[at] !== '%') break
      at += 1
      value = { kind: 'unary', operator: '%', value }
    }
    return value
  }

  const parsePower = (): FormulaExpression | null => {
    let left = parsePostfix()
    if (!left) return null
    skipSpaces()
    if (text[at] === '^') {
      at += 1
      const right = parseUnary()
      if (!right) return null
      left = { kind: 'binary', operator: '^', left, right }
    }
    return left
  }

  const parseUnary = (): FormulaExpression | null =>
    nested(() => {
      skipSpaces()
      if (text[at] === '+' || text[at] === '-') {
        const character = text[at] as '+' | '-'
        at += 1
        const value = parseUnary()
        if (!value) return null
        return { kind: 'unary', operator: character, value }
      }
      return parsePower()
    })

  const parseMultiplicative = (): FormulaExpression | null => {
    let left = parseUnary()
    if (!left) return null
    for (;;) {
      skipSpaces()
      const character = text[at]
      if (character !== '*' && character !== '/') break
      at += 1
      const right = parseUnary()
      if (!right) return null
      left = { kind: 'binary', operator: character, left, right }
    }
    return left
  }

  const parseAdditive = (): FormulaExpression | null => {
    let left = parseMultiplicative()
    if (!left) return null
    for (;;) {
      skipSpaces()
      const character = text[at]
      if (character !== '+' && character !== '-') break
      at += 1
      const right = parseMultiplicative()
      if (!right) return null
      left = { kind: 'binary', operator: character, left, right }
    }
    return left
  }

  const parseConcat = (): FormulaExpression | null => {
    let left = parseAdditive()
    if (!left) return null
    for (;;) {
      if (peek() !== '&') break
      at += 1
      const right = parseAdditive()
      if (!right) return null
      left = { kind: 'binary', operator: '&', left, right }
    }
    return left
  }

  const parseComparison = (): FormulaExpression | null =>
    nested(() => {
      let left = parseConcat()
      if (!left) return null
      for (;;) {
        skipSpaces()
        const rest = text.slice(at)
        let operator: '=' | '<>' | '<' | '<=' | '>' | '>=' | null = null
        for (const candidate of ['<>', '<=', '>=', '=', '<', '>'] as const) {
          if (rest.startsWith(candidate)) {
            operator = candidate
            break
          }
        }
        if (!operator) break
        at += operator.length
        const right = parseConcat()
        if (!right) return null
        left = { kind: 'binary', operator, left, right }
      }
      return left
    })

  skipSpaces()
  if (text[at] === '=') at += 1
  const expression = parseComparison()
  if (!expression) return null
  skipSpaces()
  return at === length ? expression : null
}

function resolveReference(reference: FormulaReference, context: FormulaContext) {
  return {
    row: reference.rowAbsolute
      ? reference.row
      : context.row + (reference.row - context.anchor.row),
    column: reference.columnAbsolute
      ? reference.column
      : context.column + (reference.column - context.anchor.column),
  }
}

function referenceValue(reference: FormulaReference, context: FormulaContext): Result {
  const { row, column } = resolveReference(reference, context)
  const cell = context.cells.get(`${row}:${column}`)
  if (!cell) return null
  if (cell.type === 'error') return ERROR
  if (typeof cell.value === 'number' || typeof cell.value === 'boolean') return cell.value
  return cell.value
}

function toNumber(value: Result): number | typeof ERROR {
  if (value === ERROR) return ERROR
  if (value === null) return 0
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  const number = Number(value.trim())
  return Number.isFinite(number) ? number : ERROR
}

function toText(value: Result): string | typeof ERROR {
  if (value === ERROR) return ERROR
  if (value === null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  return String(value)
}

function logical(value: Result): boolean | typeof ERROR {
  if (value === ERROR) return ERROR
  if (value === null) return false
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const upper = value.trim().toUpperCase()
  if (upper === 'TRUE') return true
  if (upper === 'FALSE') return false
  return value !== ''
}

function compare(left: Result, right: Result, operator: string): Result {
  if (left === ERROR || right === ERROR) return ERROR
  let first: Value = left
  let second: Value = right
  if (first === null) {
    first = typeof second === 'string' ? '' : typeof second === 'boolean' ? false : 0
  }
  if (second === null) {
    second = typeof first === 'string' ? '' : typeof first === 'boolean' ? false : 0
  }
  let ordering: number
  if (typeof first === 'string' || typeof second === 'string') {
    const a = String(first).toLowerCase()
    const b = String(second).toLowerCase()
    ordering = a < b ? -1 : a > b ? 1 : 0
  } else {
    const a = typeof first === 'boolean' ? (first ? 1 : 0) : first
    const b = typeof second === 'boolean' ? (second ? 1 : 0) : second
    ordering = a < b ? -1 : a > b ? 1 : 0
  }
  if (operator === '=') return ordering === 0
  if (operator === '<>') return ordering !== 0
  if (operator === '<') return ordering < 0
  if (operator === '<=') return ordering <= 0
  if (operator === '>') return ordering > 0
  return ordering >= 0
}

function rangeValues(
  expression: Extract<FormulaExpression, { kind: 'range' }>,
  context: FormulaContext,
): Result[] | typeof ERROR {
  const first = resolveReference(expression.from, context)
  const second = resolveReference(expression.to, context)
  const r1 = Math.min(first.row, second.row)
  const r2 = Math.max(first.row, second.row)
  const c1 = Math.min(first.column, second.column)
  const c2 = Math.max(first.column, second.column)
  if (r1 < 1 || c1 < 1 || r2 > 1_048_576 || c2 > 16_384) return ERROR
  const values: Result[] = []
  if ((r2 - r1 + 1) * (c2 - c1 + 1) <= context.cells.size) {
    for (let row = r1; row <= r2; row += 1) {
      for (let column = c1; column <= c2; column += 1) {
        const cell = context.cells.get(`${row}:${column}`)
        if (!cell) continue
        if (cell.type === 'error') return ERROR
        values.push(cell.value)
      }
    }
    return values
  }
  for (const [key, cell] of context.cells) {
    const [row, column] = key.split(':').map(Number)
    if (row === undefined || column === undefined) continue
    if (row < r1 || row > r2 || column < c1 || column > c2) continue
    if (cell.type === 'error') return ERROR
    values.push(cell.value)
  }
  return values
}

function aggregateValues(args: FormulaExpression[], context: FormulaContext): number[] | typeof ERROR {
  const numbers: number[] = []
  for (const arg of args) {
    if (arg.kind === 'range') {
      const values = rangeValues(arg, context)
      if (values === ERROR) return ERROR
      for (const value of values) {
        if (value === ERROR) return ERROR
        if (typeof value === 'number' && Number.isFinite(value)) numbers.push(value)
      }
    } else {
      const value = evaluateNode(arg, context)
      if (value === ERROR) return ERROR
      const number = toNumber(value)
      if (number === ERROR) return ERROR
      numbers.push(number)
    }
  }
  return numbers
}

function evaluateNode(expression: FormulaExpression, context: FormulaContext): Result {
  if (expression.kind === 'number' || expression.kind === 'string' || expression.kind === 'boolean') {
    return expression.value
  }
  if (expression.kind === 'reference') {
    return referenceValue(expression.reference, context)
  }
  if (expression.kind === 'range') return ERROR
  if (expression.kind === 'unary') {
    const value = evaluateNode(expression.value, context)
    if (value === ERROR) return ERROR
    const number = toNumber(value)
    if (number === ERROR) return ERROR
    if (expression.operator === '+') return number
    if (expression.operator === '-') return -number
    return number / 100
  }
  if (expression.kind === 'call') return evaluateCall(expression.name, expression.args, context)

  const operator = expression.operator
  if (operator === '&') {
    const left = toText(evaluateNode(expression.left, context))
    const right = toText(evaluateNode(expression.right, context))
    if (left === ERROR || right === ERROR) return ERROR
    return left + right
  }
  if (operator === '=' || operator === '<>' || operator === '<' || operator === '<=' || operator === '>' || operator === '>=') {
    return compare(
      evaluateNode(expression.left, context),
      evaluateNode(expression.right, context),
      operator,
    )
  }

  const left = toNumber(evaluateNode(expression.left, context))
  const right = toNumber(evaluateNode(expression.right, context))
  if (left === ERROR || right === ERROR) return ERROR
  if (operator === '+') return left + right
  if (operator === '-') return left - right
  if (operator === '*') return left * right
  if (operator === '/') return right === 0 ? ERROR : left / right
  return Math.pow(left, right)
}

function evaluateCall(name: string, args: FormulaExpression[], context: FormulaContext): Result {
  if (name === 'SUM' || name === 'AVERAGE' || name === 'MIN' || name === 'MAX' || name === 'COUNT') {
    const numbers = aggregateValues(args, context)
    if (numbers === ERROR) return ERROR
    if (name === 'COUNT') return numbers.length
    if (name === 'AVERAGE') {
      if (numbers.length === 0) return ERROR
      let total = 0
      for (const number of numbers) total += number
      return total / numbers.length
    }
    if (name === 'SUM') {
      let total = 0
      for (const number of numbers) total += number
      return total
    }
    if (numbers.length === 0) return 0
    let result = numbers[0]!
    for (let index = 1; index < numbers.length; index += 1) {
      const number = numbers[index]!
      result = name === 'MIN' ? Math.min(result, number) : Math.max(result, number)
    }
    return result
  }
  if (name === 'ROW' || name === 'COLUMN') {
    if (args.length === 0) return name === 'ROW' ? context.row : context.column
    if (args.length === 1 && args[0]!.kind === 'reference') {
      const at = resolveReference(args[0]!.reference, context)
      return name === 'ROW' ? at.row : at.column
    }
    return ERROR
  }
  if (name === 'IF') {
    if (args.length < 2 || args.length > 3) return ERROR
    const condition = logical(evaluateNode(args[0]!, context))
    if (condition === ERROR) return ERROR
    if (condition) return evaluateNode(args[1]!, context)
    return args[2] ? evaluateNode(args[2], context) : false
  }
  if (name === 'AND' || name === 'OR') {
    if (args.length === 0) return ERROR
    const values: boolean[] = []
    for (const arg of args) {
      const value = logical(evaluateNode(arg, context))
      if (value === ERROR) return ERROR
      values.push(value)
    }
    return name === 'AND' ? values.every(Boolean) : values.some(Boolean)
  }
  if (name === 'NOT') {
    if (args.length !== 1) return ERROR
    const value = logical(evaluateNode(args[0]!, context))
    return value === ERROR ? ERROR : !value
  }
  if (name === 'ISBLANK') {
    if (args.length !== 1) return ERROR
    const arg = args[0]!
    if (arg.kind === 'reference') {
      const value = referenceValue(arg.reference, context)
      return value === ERROR ? false : value === null || value === ''
    }
    const value = evaluateNode(arg, context)
    return value === ERROR ? false : value === null
  }
  if (name === 'ISNUMBER') {
    if (args.length !== 1) return ERROR
    return typeof evaluateNode(args[0]!, context) === 'number'
  }
  if (name === 'ISTEXT') {
    if (args.length !== 1) return ERROR
    return typeof evaluateNode(args[0]!, context) === 'string'
  }
  if (name === 'ISEVEN' || name === 'ISODD') {
    if (args.length !== 1) return ERROR
    const number = toNumber(evaluateNode(args[0]!, context))
    if (number === ERROR) return ERROR
    const even = Math.abs(Math.trunc(number)) % 2 === 0
    return name === 'ISEVEN' ? even : !even
  }
  if (name === 'MOD') {
    if (args.length !== 2) return ERROR
    const dividend = toNumber(evaluateNode(args[0]!, context))
    const divisor = toNumber(evaluateNode(args[1]!, context))
    if (dividend === ERROR || divisor === ERROR || divisor === 0) return ERROR
    return dividend - divisor * Math.floor(dividend / divisor)
  }
  if (name === 'ABS') {
    if (args.length !== 1) return ERROR
    const number = toNumber(evaluateNode(args[0]!, context))
    return number === ERROR ? ERROR : Math.abs(number)
  }
  if (name === 'ROUND') {
    if (args.length !== 2) return ERROR
    const number = toNumber(evaluateNode(args[0]!, context))
    const digits = toNumber(evaluateNode(args[1]!, context))
    if (number === ERROR || digits === ERROR) return ERROR
    const factor = Math.pow(10, Math.trunc(digits))
    return Math.round(number * factor) / factor
  }
  if (name === 'LEN') {
    if (args.length !== 1) return ERROR
    const text = toText(evaluateNode(args[0]!, context))
    return text === ERROR ? ERROR : text.length
  }
  if (name === 'LEFT' || name === 'RIGHT') {
    if (args.length < 1 || args.length > 2) return ERROR
    const text = toText(evaluateNode(args[0]!, context))
    if (text === ERROR) return ERROR
    const count =
      args[1] === undefined
        ? 1
        : toNumber(evaluateNode(args[1], context))
    if (count === ERROR || count < 0) return ERROR
    const amount = Math.trunc(count)
    return name === 'LEFT' ? text.slice(0, amount) : amount === 0 ? '' : text.slice(-amount)
  }
  if (name === 'MID') {
    if (args.length !== 3) return ERROR
    const text = toText(evaluateNode(args[0]!, context))
    const start = toNumber(evaluateNode(args[1]!, context))
    const count = toNumber(evaluateNode(args[2]!, context))
    if (text === ERROR || start === ERROR || count === ERROR || start < 1 || count < 0) return ERROR
    const from = Math.trunc(start) - 1
    return text.slice(from, from + Math.trunc(count))
  }
  if (name === 'LOWER' || name === 'UPPER' || name === 'TRIM') {
    if (args.length !== 1) return ERROR
    const text = toText(evaluateNode(args[0]!, context))
    if (text === ERROR) return ERROR
    if (name === 'LOWER') return text.toLowerCase()
    if (name === 'UPPER') return text.toUpperCase()
    return text.trim().replace(/\s+/g, ' ')
  }
  if (name === 'SEARCH') {
    if (args.length < 2 || args.length > 3) return ERROR
    const needle = toText(evaluateNode(args[0]!, context))
    const haystack = toText(evaluateNode(args[1]!, context))
    if (needle === ERROR || haystack === ERROR) return ERROR
    const start =
      args[2] === undefined ? 1 : toNumber(evaluateNode(args[2], context))
    if (start === ERROR || start < 1 || start > haystack.length + 1) return ERROR
    if (needle.length > 255) return ERROR
    return searchWildcard(needle, haystack, Math.trunc(start) - 1)
  }
  if (name === 'SUBSTITUTE') {
    if (args.length < 3 || args.length > 4) return ERROR
    const text = toText(evaluateNode(args[0]!, context))
    const oldText = toText(evaluateNode(args[1]!, context))
    const newText = toText(evaluateNode(args[2]!, context))
    if (text === ERROR || oldText === ERROR || newText === ERROR) return ERROR
    if (oldText === '') return text
    if (args[3] === undefined) return text.split(oldText).join(newText)
    const instance = toNumber(evaluateNode(args[3], context))
    if (instance === ERROR || instance < 1) return ERROR
    const wanted = Math.trunc(instance)
    let seen = 0
    let at = 0
    for (;;) {
      const found = text.indexOf(oldText, at)
      if (found < 0) return text
      seen += 1
      if (seen === wanted) {
        return text.slice(0, found) + newText + text.slice(found + oldText.length)
      }
      at = found + oldText.length
    }
  }
  if (name === 'CHAR') {
    if (args.length !== 1) return ERROR
    const code = toNumber(evaluateNode(args[0]!, context))
    if (code === ERROR) return ERROR
    const value = Math.trunc(code)
    if (value < 1 || value > 255) return ERROR
    return String.fromCharCode(value)
  }
  if (name === 'REGEXMATCH') {
    if (args.length !== 2) return ERROR
    const text = toText(evaluateNode(args[0]!, context))
    const pattern = toText(evaluateNode(args[1]!, context))
    if (text === ERROR || pattern === ERROR) return ERROR
    const regex = compileRegex(pattern)
    if (!regex) return ERROR
    return regex.test(text)
  }
  return ERROR
}

/**
 * Case-insensitive wildcard search: ? matches one character, * matches any run,
 * and ~ escapes the next character. Bounded pattern length and a greedy matcher
 * keep untrusted workbook input from causing catastrophic backtracking.
 */
function searchWildcard(pattern: string, text: string, from: number): number | typeof ERROR {
  const tokens: { kind: 'char' | 'any' | 'many'; value?: string }[] = []
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index]!
    if (character === '~' && index + 1 < pattern.length) {
      index += 1
      tokens.push({ kind: 'char', value: pattern[index]!.toLowerCase() })
    } else if (character === '*') {
      if (tokens[tokens.length - 1]?.kind !== 'many') tokens.push({ kind: 'many' })
    } else if (character === '?') {
      tokens.push({ kind: 'any' })
    } else {
      tokens.push({ kind: 'char', value: character.toLowerCase() })
    }
  }
  const haystack = text.toLowerCase()
  const matchAt = (start: number): boolean => {
    let token = 0
    let at = start
    let star = -1
    let mark = start
    while (at < haystack.length) {
      if (token >= tokens.length) return true
      const current = tokens[token]
      if (current && (current.kind === 'any' || (current.kind === 'char' && current.value === haystack[at]))) {
        token += 1
        at += 1
      } else if (current?.kind === 'many') {
        star = token
        token += 1
        mark = at
      } else if (star >= 0) {
        token = star + 1
        mark += 1
        at = mark
      } else {
        return false
      }
    }
    while (tokens[token]?.kind === 'many') token += 1
    return token === tokens.length
  }
  for (let start = from; start <= haystack.length; start += 1) {
    if (matchAt(start)) return start + 1
  }
  return ERROR
}

const REGEX_PATTERN_LIMIT = 200
const REGEX_QUANTIFIER_LIMIT = 6

// shortcut: REGEXMATCH uses bounded JavaScript RegExp with risky-pattern rejection, move to a linear-time regex engine when workbook patterns need lookaround or heavy repetition syntax
function compileRegex(pattern: string): RegExp | null {
  if (pattern.length === 0 || pattern.length > REGEX_PATTERN_LIMIT) return null
  if (/\\[1-9]/.test(pattern)) return null
  if (/\(\?[=!<]/.test(pattern)) return null
  let quantifiers = 0
  let depth = 0
  const groups: { alternation: boolean; quantifier: boolean }[] = []
  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index]!
    if (character === '\\') {
      index += 1
      continue
    }
    if (character === '[') {
      index += 1
      while (index < pattern.length && pattern[index] !== ']') {
        if (pattern[index] === '\\') index += 1
        index += 1
      }
      continue
    }
    if (character === '(') {
      depth += 1
      groups.push({ alternation: false, quantifier: false })
      if (pattern[index + 1] === '?') {
        if (pattern[index + 2] !== ':') return null
        index += 2
      }
      continue
    }
    if (character === ')') {
      const group = groups.pop()
      depth -= 1
      const next = pattern[index + 1]
      if (next && /[*+?{]/.test(next) && group && (group.quantifier || group.alternation)) {
        return null
      }
      if (group && (group.quantifier || group.alternation) && depth > 0) {
        const parent = groups[groups.length - 1]
        if (parent) parent.quantifier = true
      }
      continue
    }
    if (character === '|' && groups.length > 0) {
      groups[groups.length - 1]!.alternation = true
      continue
    }
    if (character === '*' || character === '+' || character === '?') {
      quantifiers += 1
      if (groups.length > 0) groups[groups.length - 1]!.quantifier = true
      continue
    }
    if (character === '{') {
      const close = pattern.indexOf('}', index + 1)
      if (close > index && /^\d+(?:,\d*)?$/.test(pattern.slice(index + 1, close))) {
        quantifiers += 1
        if (groups.length > 0) groups[groups.length - 1]!.quantifier = true
        index = close
      }
    }
  }
  if (quantifiers > REGEX_QUANTIFIER_LIMIT) return null
  try {
    return new RegExp(pattern)
  } catch {
    return null
  }
}

/** True when the formula evaluates to a true boolean or nonzero number for this cell. */
export function testFormula(expression: FormulaExpression, context: FormulaContext): boolean {
  const result = evaluateNode(expression, context)
  if (result === ERROR) return false
  if (typeof result === 'boolean') return result
  return typeof result === 'number' ? result !== 0 : false
}

/** The finite number a threshold formula evaluates to, or null when it cannot be evaluated. */
export function evaluateFormulaNumber(
  expression: FormulaExpression,
  context: FormulaContext,
): number | null {
  const result = evaluateNode(expression, context)
  if (result === ERROR) return null
  const number = toNumber(result)
  return number === ERROR || !Number.isFinite(number) ? null : number
}

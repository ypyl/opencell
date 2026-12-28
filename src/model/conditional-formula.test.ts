import { describe, expect, it } from 'vitest'
import { cellKey, type Cell } from './types'
import {
  evaluateFormulaNumber,
  parseFormula,
  parseThresholdFormula,
  testFormula,
  type FormulaContext,
} from './conditional-formula'

const number = (value: number): Cell => ({ type: 'number', value, display: String(value), style: 0 })
const text = (value: string): Cell => ({ type: 'text', value, display: value, style: 0 })

const cells = new Map<string, Cell>([
  [cellKey(1, 1), number(10)],
  [cellKey(1, 2), text('  Hello  ')],
  [cellKey(2, 2), text('abc')],
  [cellKey(2, 1), text('yes')],
])

function test(formula: string, context: Partial<FormulaContext> = {}): boolean {
  const expression = parseFormula(formula)
  expect(expression, formula).not.toBeNull()
  return testFormula(expression!, {
    row: 1,
    column: 1,
    anchor: { row: 1, column: 1 },
    cells,
    ...context,
  })
}

describe('a formula conditional expression', () => {
  it('evaluates comparison and arithmetic expressions', () => {
    expect(test('=A1+5>12')).toBe(true)
    expect(test('A1*2=21')).toBe(false)
    expect(test('10%>0.05')).toBe(true)
    expect(test('2^3=8')).toBe(true)
  })

  it('evaluates logical and reference functions', () => {
    expect(test('AND(A1>5, OR(A2="yes", FALSE))')).toBe(true)
    expect(test('NOT(ISBLANK(C1))')).toBe(false)
    expect(test('COLUMN()=2', { column: 2, anchor: { row: 1, column: 2 } })).toBe(true)
    expect(test('ROW(A5)=5')).toBe(true)
  })

  it('evaluates numeric and text functions', () => {
    expect(test('ISNUMBER(A1)')).toBe(true)
    expect(test('ISTEXT(B1)')).toBe(true)
    expect(test('ISBLANK(C1)')).toBe(true)
    expect(test('ABS(-3)=3')).toBe(true)
    expect(test('ROUND(2.56,1)=2.6')).toBe(true)
    expect(test('MOD(7,3)=1')).toBe(true)
    expect(test('ISODD(7)')).toBe(true)
    expect(test('ISEVEN(7)')).toBe(false)
    expect(test('LEN(TRIM(B1))=5')).toBe(true)
    expect(test('LOWER(B2)="abc"')).toBe(true)
    expect(test('UPPER(B2)="ABC"')).toBe(true)
    expect(test('LEFT(B2,2)="ab"')).toBe(true)
    expect(test('RIGHT(B2,2)="bc"')).toBe(true)
    expect(test('MID(B2,2,1)="b"')).toBe(true)
    expect(test('IF(A1>5,1,0)=1')).toBe(true)
  })

  it('searches text in a formula rule', () => {
    expect(test('ISNUMBER(SEARCH("HELLO",B1))')).toBe(true)
    expect(test('ISNUMBER(SEARCH("*ell?*",B1))')).toBe(true)
    expect(test('SEARCH("LO",B1)=6')).toBe(true)
    expect(test('ISNUMBER(SEARCH("missing",B1))')).toBe(false)
  })

  it('substitutes text and inserts a line break in a formula rule', () => {
    expect(test('SUBSTITUTE(B2,"b","x")="axc"')).toBe(true)
    expect(test('SUBSTITUTE("a,b,c",",","-",2)="a,b-c"')).toBe(true)
    expect(test('CHAR(65)="A"')).toBe(true)
    expect(test('LEN("a"&CHAR(10)&"b")=3')).toBe(true)
  })

  it('matches a regular expression in a formula rule', () => {
    expect(test('REGEXMATCH(B1,"H.llo")')).toBe(true)
    expect(test('REGEXMATCH(B2,"^a.c$")')).toBe(true)
    expect(test('REGEXMATCH(B2,"CAT")')).toBe(false)
  })

  it('leaves cells unchanged for an invalid regular expression', () => {
    expect(test('REGEXMATCH(B2,"[")')).toBe(false)
    expect(test('REGEXMATCH(B2,"(a+)+$")')).toBe(false)
    expect(test('REGEXMATCH(B2,"(a|aa)+$")')).toBe(false)
    expect(parseFormula('REGEXMATCH(B2,"a".repeat(300))')).toBeNull()
  })

  it('rejects unsupported formulas', () => {
    expect(parseFormula('COUNTIF(A1,1)')).toBeNull()
    expect(parseFormula('Sheet2!A1>5')).toBeNull()
    expect(parseFormula('A1>')).toBeNull()
    expect(parseFormula('SUM(A1)')).toBeNull()
    expect(parseFormula('A1:A2')).toBeNull()
    expect(parseFormula(`${'('.repeat(100)}1${')'.repeat(100)}`)).toBeNull()
  })
})

const rangeCells = new Map<string, Cell>([
  [cellKey(1, 1), number(10)],
  [cellKey(2, 1), number(20)],
  [cellKey(3, 1), number(30)],
  [cellKey(1, 2), number(4)],
  [cellKey(2, 2), text('skip')],
  [cellKey(3, 2), number(6)],
])

function threshold(formula: string): number | null {
  const expression = parseThresholdFormula(formula)
  if (!expression) return null
  return evaluateFormulaNumber(expression, {
    row: 1,
    column: 1,
    anchor: { row: 1, column: 1 },
    cells: rangeCells,
  })
}

describe('a colour-scale threshold formula', () => {
  it('evaluates aggregate functions over a range in a threshold', () => {
    expect(threshold('SUM(A1:A3)')).toBe(60)
    expect(threshold('AVERAGE(A1:A3)')).toBe(20)
    expect(threshold('MIN(A1:A3)')).toBe(10)
    expect(threshold('MAX(A1:A3)')).toBe(30)
    expect(threshold('COUNT(A1:A3)')).toBe(3)
    expect(threshold('COUNT(B1:B3)')).toBe(2)
    expect(threshold('AVERAGE(B1:B3)')).toBe(5)
    expect(threshold('SUM(A1:A3,B1:B3)')).toBe(70)
  })

  it('evaluates functions and arithmetic in a threshold', () => {
    expect(threshold('IF(A1>5,ROUND(SUM(A1:A3)/COUNT(A1:A3),0),0)')).toBe(20)
    expect(threshold('ABS(MIN(A1:A3)-MAX(A1:A3))')).toBe(20)
    expect(threshold('AVERAGE(A1:A3)*2^2')).toBe(80)
    expect(threshold('=A1+10%*A1')).toBe(11)
  })

  it('ignores a threshold formula it cannot evaluate', () => {
    expect(threshold('COUNTIF(A1:A3,1)')).toBeNull()
    expect(threshold('SUM(A1:)')).toBeNull()
    expect(threshold('A1:A3')).toBeNull()
    expect(threshold('1/0')).toBeNull()
  })
})

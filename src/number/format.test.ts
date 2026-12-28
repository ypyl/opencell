import { describe, expect, it } from 'vitest'
import { builtinFormat, formatCell, formatValue, serialToDate } from './format'

const ctx = { date1904: false }

const cases: [string, number, string][] = [
  ['0', 12.4, '12'],
  ['0.00', 12.4, '12.40'],
  ['#,##0', 1234567, '1,234,567'],
  ['#,##0.00', 1234.5, '1,234.50'],
  ['0%', 0.25, '25%'],
  ['0.00%', 0.256, '25.60%'],
  ['"$"#,##0.00', 1234.5, '$1,234.50'],
  ['€ #,##0', 1000, '€ 1,000'],
  ['0;-0', -5, '-5'],
  ['#,###', 1000000, '1,000,000'],
]

describe('the number formatter', () => {
  it('shows a percentage and a currency amount', () => {
    expect(formatValue(0.256, '0.00%', ctx)).toBe('25.60%')
    expect(formatValue(1234.5, '"$"#,##0.00', ctx)).toBe('$1,234.50')
  })

  it.each(cases)('formats %s as %s', (code, value, expected) => {
    expect(formatValue(value, code, ctx)).toBe(expected)
  })

  it('shows a date as a date rather than its serial number', () => {
    expect(formatValue(45672, 'yyyy-mm-dd', ctx)).toBe('2025-01-15')
    expect(formatValue(45672, 'd-mmm-yy', ctx)).toBe('15-Jan-25')
    expect(formatValue(45672, 'mmmm d, yyyy', ctx)).toBe('January 15, 2025')
  })

  it('handles Excel\u2019s fake 29 February 1900', () => {
    expect(serialToDate(59, false)).toMatchObject({ year: 1900, month: 2, day: 28 })
    expect(serialToDate(61, false)).toMatchObject({ year: 1900, month: 3, day: 1 })
  })

  it('counts from 1904 when the file says so', () => {
    expect(formatValue(0, 'yyyy-mm-dd', { date1904: true })).toBe('1904-01-01')
  })

  it('shows a time', () => {
    expect(formatValue(0.5, 'h:mm', ctx)).toBe('12:00')
    expect(formatValue(0.75, 'h:mm:ss', ctx)).toBe('18:00:00')
  })

  it('shows elapsed time beyond a day', () => {
    expect(formatValue(0, '[h]:mm', ctx)).toBe('0:00')
    expect(formatValue(0.5, '[h]:mm', ctx)).toBe('12:00')
    expect(formatValue(1.5, '[h]:mm', ctx)).toBe('36:00')
    expect(formatValue(0.0416666666666667, '[m]:ss', ctx)).toBe('60:00')
    expect(formatValue(1.5, '[hh]:mm', ctx)).toBe('36:00')
    expect(formatValue(0, '[Red]\\-[h]:mm;[Blue]\\+[h]:mm', ctx)).toBe('-0:00')
  })

  it('shows the stored value when the format cannot be read', () => {
    expect(formatValue(45672, '[>=abc]#,##0', ctx)).toBeNull()
    expect(formatValue(1.5, '# ??/', ctx)).toBeNull()
  })

  it('shows a number that is not finite instead of crashing a date format', () => {
    expect(formatValue(Number.NaN, 'yyyy-mm-dd', ctx)).toBe('NaN')
    expect(formatValue(Number.POSITIVE_INFINITY, 'd-mmm-yy', ctx)).toBe('Infinity')
  })
})

describe('the formatter fallback', () => {
  it('leaves plain text alone', () => {
    expect(formatValue('hello', '', ctx)).toBe('hello')
    expect(formatValue('hello', 'General', ctx)).toBe('hello')
  })

  it('shows a boolean the way a spreadsheet does', () => {
    expect(formatValue(true, '', ctx)).toBe('TRUE')
  })
})

describe('a conditional number format', () => {
  it('draws the section whose condition matches the value', () => {
    const code = '[>100]0;[<=-100](0);0.0'

    expect(formatValue(150, code, ctx)).toBe('150')
    expect(formatValue(-150, code, ctx)).toBe('(150)')
  })

  it('uses the unconditional section when no condition matches', () => {
    const code = '[>100]0;[<=-100](0);0.00'

    expect(formatValue(50, code, ctx)).toBe('50.00')
    expect(formatValue(0, code, ctx)).toBe('0.00')
  })

  it("keeps a matching conditional section's own sign", () => {
    const code = '[<0]-0;[>=0]+0'

    expect(formatValue(-150, code, ctx)).toBe('-150')
    expect(formatValue(150, code, ctx)).toBe('+150')
    expect(formatValue(0, code, ctx)).toBe('+0')
  })

  it('ignores colour brackets beside a condition', () => {
    const code = '[>100][GREEN]#,##0;[CYAN]#,##0'

    expect(formatValue(1234, code, ctx)).toBe('1,234')
    expect(formatValue(50, code, ctx)).toBe('50')
  })

  it('shows a number in general form when no conditional section matches', () => {
    const code = '[>100]0;[<0](0)'

    expect(formatValue(50, code, ctx)).toBe('50')
    expect(formatValue(1.5, code, ctx)).toBe('1.5')
  })

  it('shows the stored value when a condition cannot be read', () => {
    expect(formatValue(5, '[<>]#,##0', ctx)).toBeNull()
    expect(formatValue(5, '[>0][<10]0', ctx)).toBeNull()
  })
})

describe('a number whose format writes its own sign', () => {
  it('shows a negative the way its own section writes it', () => {
    expect(formatValue(-324324, '#,##0.00;(#,##0.00)', ctx)).toBe('(324,324.00)')
    // One section only, so the minus is the formatter's to add.
    expect(formatValue(-12.4, '0.00', ctx)).toBe('-12.40')
  })

  it('shows a number in scientific notation', () => {
    expect(formatValue(234, '0.00E+00', ctx)).toBe('2.34E+02')
    expect(formatValue(0.0045, '0.00E+00', ctx)).toBe('4.50E-03')
    expect(formatValue(0, '0.00E+00', ctx)).toBe('0.00E+00')
  })

  it('draws the accounting padding as a space', () => {
    expect(formatValue(2000, '_("$"* #,##0.00_)', ctx)).toBe(' $2,000.00 ')
  })

  it('splits an accounting format at its fill token', () => {
    const code = '_("$"* #,##0.00_);_("$"* \\(#,##0.00\\);_(@_)'

    expect(formatCell(2000, code, ctx)).toEqual({
      display: ' $2,000.00 ',
      accounting: { left: ' $', right: '2,000.00 ' },
    })
    expect(formatCell(-2000, code, ctx)).toEqual({
      display: ' $(2,000.00)',
      accounting: { left: ' $', right: '(2,000.00)' },
    })
  })
})
describe('a backslash escape in a format', () => {
  it('draws the character it escapes', () => {
    expect(formatValue(666, '\\$#,##0', ctx)).toBe('$666')
    expect(formatValue(-666, '\\$#,##0;\\(\\$#,##0\\)', ctx)).toBe('($666)')
    expect(formatValue(0, '\\$#,##0;\\(\\$#,##0\\);\\$#,##0', ctx)).toBe('$0')
  })
})
describe('rounding a displayed number', () => {
  it('rounds the stored decimal half away from zero', () => {
    expect(formatValue(1.1499999999999999, '0.0', ctx)).toBe('1.2')
    expect(formatValue(0.95, '0.0', ctx)).toBe('1.0')
    expect(formatValue(2.5, '0', ctx)).toBe('3')
    expect(formatValue(2.2499999999999964, '0.0', ctx)).toBe('2.3')
    expect(formatValue(1234567.85, '#,##0.0', ctx)).toBe('1,234,567.9')
  })
})
describe('the built-in short date', () => {
  it('draws the English short date, as a spreadsheet does', () => {
    expect(formatValue(44927, 'm/d/yyyy', ctx)).toBe('1/1/2023')
  })
})
describe('a number shown as a fraction', () => {
  it('shows a mixed fraction with a whole part', () => {
    expect(formatValue(1.5, '# ?/?', ctx)).toBe('1 1/2')
    expect(formatValue(2.25, '0 ?/?', ctx)).toBe('2 1/4')
    expect(formatValue(0.5, '# ?/?', ctx)).toBe('1/2')
    expect(formatValue(0.5, '0 ?/?', ctx)).toBe('0 1/2')
    expect(formatValue(2, '# ?/?', ctx)).toBe('2')
    expect(formatValue(0, '# ?/?', ctx)).toBe('0')
    expect(formatValue(1.5, builtinFormat(12), ctx)).toBe('1 1/2')
    expect(formatValue(-1.5, '# ?/?', ctx)).toBe('-1 1/2')
    expect(formatValue(-1.5, '# ?/?;(# ?/?)', ctx)).toBe('(1 1/2)')
  })

  it('shows an improper fraction when the format has no whole part', () => {
    expect(formatValue(1.5, '?/?', ctx)).toBe('3/2')
    expect(formatValue(2, '?/?', ctx)).toBe('2/1')
    expect(formatValue(0.75, '??/??', ctx)).toBe('3/4')
  })

  it("fits the denominator to the format's width", () => {
    expect(formatValue(1.26, '# ?/?', ctx)).toBe('1 1/4')
    expect(formatValue(1.26, '# ??/??', ctx)).toBe('1 13/50')
    expect(formatValue(1.5, '# ??/??', ctx)).toBe('1 1/2')
    expect(formatValue(1.5, builtinFormat(13), ctx)).toBe('1 1/2')
    expect(formatValue(1.99, '# ?/?', ctx)).toBe('2')
  })

  it('keeps a fixed denominator the format names', () => {
    expect(formatValue(1.5, '# ?/8', ctx)).toBe('1 4/8')
    expect(formatValue(0.375, '# ?/8', ctx)).toBe('3/8')
    expect(formatValue(1.65, '# ??/100', ctx)).toBe('1 65/100')
    expect(formatValue(1.65, '?/10', ctx)).toBe('17/10')
  })

  it('falls back on a fraction format it cannot read', () => {
    expect(formatValue(1.5, '# ?/', ctx)).toBeNull()
    expect(formatValue(1.5, '# ?/?/?', ctx)).toBeNull()
    expect(formatValue(1.5, '# ?/x', ctx)).toBeNull()
    expect(formatValue(1.5, '# ?/0', ctx)).toBeNull()
  })
})
import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, readIndexedPalette, resolveColor, tintColor } from './theme'

describe('resolving a colour', () => {
  it('reads eight hex digits with and without alpha', () => {
    expect(resolveColor({ rgb: 'FFFF0000' }, DEFAULT_THEME)).toBe('rgb(255, 0, 0)')
    expect(resolveColor({ rgb: '80FF0000' }, DEFAULT_THEME)).toBe('rgba(255, 0, 0, 0.5019607843137255)')
  })

  it('reads a theme index', () => {
    expect(resolveColor({ theme: '4' }, DEFAULT_THEME)).toBe('rgb(68, 114, 196)')
    // The file numbers from the background: 1 is Text 1, the dark ink, and 0 is
    // Background 1, the light one.
    expect(resolveColor({ theme: '1' }, DEFAULT_THEME)).toBe('rgb(0, 0, 0)')
    expect(resolveColor({ theme: '0' }, DEFAULT_THEME)).toBe('rgb(255, 255, 255)')
    expect(resolveColor({ theme: '2' }, DEFAULT_THEME)).toBe('rgb(231, 230, 230)')
    expect(resolveColor({ theme: '3' }, DEFAULT_THEME)).toBe('rgb(68, 84, 106)')
  })

  it('resolves a theme colour against a palette already read as colours', () => {
    const read = ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(31, 73, 125)', 'rgb(238, 236, 225)', 'rgb(79, 129, 189)', 'rgb(192, 80, 77)']

    expect(resolveColor({ theme: '5' }, read)).toBe('rgb(192, 80, 77)')
    // The fill behind a noted cell in a private workbook fixture.
    const tint = resolveColor({ theme: '5', tint: '0.79998168889431442' }, read)
    expect(tint).toBe(tintColor('rgb(192, 80, 77)', 0.79998168889431442))
    expect(tint).not.toBeNull()
  })

  it('reads an index into the legacy palette', () => {
    expect(resolveColor({ indexed: '2' }, DEFAULT_THEME)).toBe('rgb(255, 0, 0)')
  })

  it('returns nothing for a colour that cannot be resolved', () => {
    expect(resolveColor({ theme: '99' }, DEFAULT_THEME)).toBeNull()
    expect(resolveColor({ rgb: 'not a colour' }, DEFAULT_THEME)).toBeNull()
    expect(resolveColor({}, DEFAULT_THEME)).toBeNull()
  })
})

describe('reading a custom indexed palette', () => {
  it('reads indexed colours and treats eight-digit entries as opaque', () => {
    const document = new DOMParser().parseFromString(
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<colors><indexedColors><rgbColor rgb="00E8E8E8"/><rgbColor rgb="00094A74"/></indexedColors></colors>' +
      '</styleSheet>',
      'application/xml',
    )

    expect(readIndexedPalette(document)).toEqual(['rgb(232, 232, 232)', 'rgb(9, 74, 116)'])
  })
})

describe('tinting a colour', () => {
  it('moves a colour to white at one end and black at the other', () => {
    expect(tintColor('rgb(68, 114, 196)', 1)).toBe('rgb(255, 255, 255)')
    expect(tintColor('rgb(68, 114, 196)', -1)).toBe('rgb(0, 0, 0)')
  })

  it('moves a colour part of the way without leaving its hue', () => {
    const lighter = tintColor('rgb(68, 114, 196)', 0.4)
    const darker = tintColor('rgb(68, 114, 196)', -0.25)

    expect(luminance(lighter)).toBeGreaterThan(luminance('rgb(68, 114, 196)'))
    expect(luminance(darker)).toBeLessThan(luminance('rgb(68, 114, 196)'))
  })
})

function luminance(color: string): number {
  const [r, g, b] = color.match(/\d+/g)?.map(Number) ?? [0, 0, 0]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

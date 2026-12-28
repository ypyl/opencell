import { describe, expect, it } from 'vitest'
import {
  buildWmf,
  createBrushIndirect,
  createFont,
  createPenIndirect,
  deleteObject,
  ellipse,
  intersectClipRect,
  polygon,
  polyline,
  rectangle,
  roundRect,
  selectObject,
  setTextColor,
  setWindowExt,
  setWindowOrg,
  stretchDib,
  textOut,
  wmfColor,
  wmfRecord,
} from '../test/wmf-builder'
import { dib24 } from '../test/emf-builder'
import { wmfToSvg, wmfToSvgDataUrl } from './wmf'

const bounds = { left: 0, top: 0, right: 100, bottom: 100 }

function parse(svg: string | null): Document {
  expect(svg).not.toBeNull()
  return new DOMParser().parseFromString(svg!, 'image/svg+xml')
}

function all(document: Document, name: string): Element[] {
  return [...document.getElementsByTagName('*')].filter((node) => node.localName === name)
}

describe('the WMF decoder', () => {
  it('draws filled and outlined polygons with the selected objects', () => {
    const svg = wmfToSvg(
      buildWmf(bounds, [
        createBrushIndirect(wmfColor(0, 128, 0)),
        createPenIndirect(wmfColor(255, 0, 0), 0, 2),
        selectObject(0),
        selectObject(1),
        polygon([
          { x: 10, y: 10 },
          { x: 40, y: 10 },
          { x: 25, y: 35 },
        ]),
        polyline([
          { x: 50, y: 50 },
          { x: 80, y: 80 },
        ]),
      ]),
    )
    const document = parse(svg)
    const paths = all(document, 'path')

    expect(paths).toHaveLength(2)
    expect(paths[0]!.getAttribute('d')).toBe('M10 10 L40 10 L25 35 Z')
    expect(paths[0]!.getAttribute('fill')).toBe('#008000')
    expect(paths[0]!.getAttribute('stroke')).toBe('#ff0000')
    expect(paths[0]!.getAttribute('stroke-width')).toBe('2')
    expect(paths[1]!.getAttribute('fill')).toBe('none')
    expect(paths[1]!.getAttribute('d')).toBe('M50 50 L80 80')
  })

  it('draws rectangles, ellipses and rounded rectangles', () => {
    const svg = wmfToSvg(
      buildWmf(bounds, [
        createBrushIndirect(wmfColor(0, 0, 255)),
        selectObject(0),
        rectangle(10, 10, 40, 30),
        ellipse(50, 10, 90, 50),
        roundRect(10, 60, 50, 90, 8, 8),
      ]),
    )
    const document = parse(svg)

    expect(all(document, 'rect')).toHaveLength(2)
    expect(all(document, 'rect')[0]!.getAttribute('fill')).toBe('#0000ff')
    expect(all(document, 'rect')[1]!.getAttribute('rx')).toBe('4')
    expect(all(document, 'ellipse')).toHaveLength(1)
  })

  it('maps logical coordinates through the window and viewport transform', () => {
    const svg = wmfToSvg(
      buildWmf(bounds, [
        setWindowOrg(10, 10),
        setWindowExt(50, 50),
        rectangle(10, 10, 30, 30),
      ]),
    )
    const document = parse(svg)
    const rect = all(document, 'rect')[0]!

    expect(document.documentElement.getAttribute('viewBox')).toBe('0 0 100 100')
    expect(rect.getAttribute('x')).toBe('0')
    expect(rect.getAttribute('y')).toBe('0')
    expect(rect.getAttribute('width')).toBe('40')
    expect(rect.getAttribute('height')).toBe('40')
  })

  it('draws text with the selected font and text colour', () => {
    const svg = wmfToSvg(
      buildWmf(bounds, [
        createFont({ height: 20, weight: 700, italic: true, underline: true, face: 'Arial' }),
        selectObject(0),
        setTextColor(wmfColor(255, 0, 0)),
        textOut(10, 30, 'A & <B>'),
      ]),
    )
    const document = parse(svg)
    const text = all(document, 'text')[0]!

    expect(text.textContent).toBe('A & <B>')
    expect(text.getAttribute('fill')).toBe('#ff0000')
    expect(text.getAttribute('font-family')).toContain('Arial')
    expect(text.getAttribute('font-size')).toBe('20')
    expect(text.getAttribute('font-weight')).toBe('700')
    expect(text.getAttribute('font-style')).toBe('italic')
    expect(text.getAttribute('text-decoration')).toBe('underline')
  })

  it('draws an embedded bitmap image in its destination rectangle', () => {
    const { header, bits } = dib24(2, 1, [
      [255, 0, 0],
      [0, 0, 255],
    ])
    const svg = wmfToSvg(
      buildWmf(bounds, [stretchDib({ left: 10, top: 20, right: 30, bottom: 40 }, header, bits)]),
    )
    const document = parse(svg)
    const image = all(document, 'image')[0]!

    expect(image.getAttribute('x')).toBe('10')
    expect(image.getAttribute('y')).toBe('20')
    expect(image.getAttribute('width')).toBe('20')
    expect(image.getAttribute('height')).toBe('20')
    expect(image.getAttribute('href')?.startsWith('data:image/png;base64,')).toBe(true)
  })

  it('clips drawing to an intersecting rectangle', () => {
    const svg = wmfToSvg(
      buildWmf(bounds, [
        createBrushIndirect(wmfColor(0, 0, 255)),
        selectObject(0),
        intersectClipRect(20, 20, 60, 60),
        rectangle(0, 0, 100, 100),
      ]),
    )
    const document = parse(svg)

    expect(all(document, 'clipPath')).toHaveLength(1)
    expect(all(document, 'g').some((node) => node.hasAttribute('clip-path'))).toBe(true)
  })

  it('restores and deletes selected objects', () => {
    const svg = wmfToSvg(
      buildWmf(bounds, [
        createBrushIndirect(wmfColor(255, 0, 0)),
        createBrushIndirect(wmfColor(0, 255, 0)),
        selectObject(0),
        deleteObject(0),
        wmfRecord(0x001e),
        selectObject(1),
        createBrushIndirect(wmfColor(0, 0, 255)),
        selectObject(0),
        wmfRecord(0x0127, [0]),
        rectangle(0, 0, 10, 10),
      ]),
    )
    const document = parse(svg)
    const rect = all(document, 'rect')[0]!

    expect(rect.getAttribute('fill')).toBe('#ff0000')
  })

  it('returns null for malformed or truncated metafiles', () => {
    expect(wmfToSvg(new Uint8Array([1, 2, 3]))).toBeNull()
    const good = buildWmf(bounds, [rectangle(0, 0, 10, 10)])
    expect(wmfToSvg(good.slice(0, good.length - 4))).toBeNull()
    expect(wmfToSvg(good.slice(0, good.length - 6))).toBeNull()
    const bad = good.slice()
    bad[22] = 9
    expect(wmfToSvg(bad)).toBeNull()
    const corruptRecord = good.slice()
    corruptRecord[40] = 0xff
    corruptRecord[41] = 0xff
    corruptRecord[42] = 0xff
    corruptRecord[43] = 0x7f
    expect(wmfToSvg(corruptRecord)).toBeNull()
  })

  it('returns a valid SVG data URL for a picture', () => {
    const dataUrl = wmfToSvgDataUrl(buildWmf(bounds, [rectangle(0, 0, 10, 10)]))
    expect(dataUrl?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const svg = atob(dataUrl!.slice('data:image/svg+xml;base64,'.length))
    expect(svg).toContain('<svg')
  })
})

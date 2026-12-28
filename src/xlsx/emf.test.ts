import { describe, expect, it } from 'vitest'
import {
  beginPath,
  buildEmf,
  clearClipRegion,
  closeFigure,
  createBrushIndirect,
  createFont,
  createPenIndirect,
  deleteObject,
  dib24,
  ellipse,
  emfColor,
  extTextOut,
  fillPath,
  intersectClipRect,
  lineTo,
  moveToEx,
  polygon16,
  rectangle,
  restoreDc,
  roundRect,
  saveDc,
  selectClipRect,
  selectObject,
  setBkColor,
  setBkMode,
  setMapMode,
  setTextAlign,
  setWorldTransform,
  setTextColor,
  setViewportExt,
  setViewportOrg,
  setWindowExt,
  setWindowOrg,
  strokePath,
  stretchDibits,
} from '../test/emf-builder'
import { emfToSvg, emfToSvgDataUrl } from './emf'

const bounds = { left: 0, top: 0, right: 100, bottom: 100 }

function parse(svg: string | null): Document {
  expect(svg).not.toBeNull()
  return new DOMParser().parseFromString(svg!, 'image/svg+xml')
}

function all(document: Document, name: string): Element[] {
  return [...document.getElementsByTagName('*')].filter((node) => node.localName === name)
}

describe('the EMF decoder', () => {
  it('maps logical coordinates with the window and viewport transform', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        setMapMode(8),
        setWindowOrg(0, 0),
        setViewportOrg(10, 20),
        setWindowExt(100, 100),
        setViewportExt(200, 100),
        createBrushIndirect(1, emfColor(255, 0, 0)),
        selectObject(1),
        createPenIndirect(2, emfColor(0, 0, 255), 0, 2),
        selectObject(2),
        rectangle(0, 0, 50, 40),
      ]),
    )
    const document = parse(svg)
    const root = document.documentElement
    const rect = all(document, 'rect')[0]!

    expect(root.getAttribute('viewBox')).toBe('0 0 100 100')
    // The window fits inside the view box.
    expect(svg).toContain('matrix(2 0 0 1 10 20)')
    expect(rect.getAttribute('fill')).toBe('#ff0000')
    expect(rect.getAttribute('stroke')).toBe('#0000ff')
  })

  it('applies a world transform before the page transform', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(0, 0, 0)),
        selectObject(1),
        setWorldTransform(2, 0, 0, 3, 10, 20),
        rectangle(0, 0, 10, 10),
      ]),
    )

    expect(svg).toContain('matrix(2 0 0 3 10 20)')
  })

  it('draws polygons, ellipses, rounded rectangles and lines with current objects', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(0, 128, 0)),
        selectObject(1),
        createPenIndirect(2, emfColor(255, 0, 0), 0, 2),
        selectObject(2),
        polygon16([
          { x: 10, y: 10 },
          { x: 40, y: 10 },
          { x: 25, y: 35 },
        ]),
        ellipse(50, 10, 90, 50),
        roundRect(10, 50, 40, 80, 10, 10),
        moveToEx(50, 60),
        lineTo(90, 90),
      ]),
    )
    const document = parse(svg)
    const path = all(document, 'path')[0]!
    const ellipseNode = all(document, 'ellipse')[0]!
    const line = all(document, 'line')[0]!
    const rect = all(document, 'rect')[0]!

    expect(path.getAttribute('d')).toBe('M10 10 L40 10 L25 35 Z')
    expect(path.getAttribute('fill')).toBe('#008000')
    expect(path.getAttribute('stroke')).toBe('#ff0000')
    expect(ellipseNode.getAttribute('fill')).toBe('#008000')
    expect(rect.getAttribute('rx')).toBe('5')
    expect(line.getAttribute('x2')).toBe('90')
    expect(line.getAttribute('stroke')).toBe('#ff0000')
  })

  it('draws a recorded path once filled and stroked', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(255, 255, 0)),
        selectObject(1),
        createPenIndirect(2, emfColor(0, 0, 0), 0, 1),
        selectObject(2),
        beginPath(),
        moveToEx(10, 10),
        lineTo(80, 10),
        lineTo(80, 80),
        closeFigure(),
        fillPath(),
        strokePath(),
      ]),
    )
    const document = parse(svg)
    const paths = all(document, 'path')

    expect(paths).toHaveLength(2)
    expect(paths[0]!.getAttribute('d')).toContain('Z')
    expect(paths[0]!.getAttribute('fill')).toBe('#ffff00')
    expect(paths[0]!.getAttribute('stroke')).toBe('none')
    expect(paths[1]!.getAttribute('fill')).toBe('none')
    expect(paths[1]!.getAttribute('stroke')).toBe('#000000')
  })

  it('draws positioned text with its font, alignment, colours and background', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createFont(1, {
          height: -20,
          weight: 700,
          italic: true,
          underline: true,
          face: 'Arial',
        }),
        selectObject(1),
        setTextColor(emfColor(255, 0, 0)),
        setBkColor(emfColor(255, 255, 0)),
        setBkMode(2),
        setTextAlign(0x06 | 0x08),
        extTextOut(
          { x: 50, y: 50 },
          'A & <B>',
          {
            format: 0x0002,
            rect: { left: 10, top: 20, right: 90, bottom: 60 },
          },
        ),
      ]),
    )
    const document = parse(svg)
    const text = all(document, 'text')[0]!
    const background = all(document, 'rect')[0]!

    expect(text.textContent).toBe('A & <B>')
    expect(text.getAttribute('fill')).toBe('#ff0000')
    expect(text.getAttribute('font-family')).toContain('Arial')
    expect(text.getAttribute('font-size')).toBe('20')
    expect(text.getAttribute('font-weight')).toBe('700')
    expect(text.getAttribute('font-style')).toBe('italic')
    expect(text.getAttribute('text-decoration')).toBe('underline')
    expect(text.getAttribute('text-anchor')).toBe('middle')
    expect(background.getAttribute('fill')).toBe('#ffff00')
  })

  it('draws an embedded bitmap image in its destination rectangle', () => {
    const { header, bits } = dib24(2, 1, [
      [255, 0, 0],
      [0, 0, 255],
    ])
    const svg = emfToSvg(
      buildEmf(bounds, [
        stretchDibits({ left: 10, top: 20, right: 30, bottom: 40 }, header, bits),
      ]),
    )
    const document = parse(svg)
    const image = all(document, 'image')[0]!

    expect(image.getAttribute('x')).toBe('10')
    expect(image.getAttribute('y')).toBe('20')
    expect(image.getAttribute('width')).toBe('20')
    expect(image.getAttribute('height')).toBe('20')
    const href = image.getAttribute('href')!
    expect(href.startsWith('data:image/png;base64,')).toBe(true)
    const png = atob(href.slice('data:image/png;base64,'.length))
    expect([...png.slice(0, 4)].map((character) => character.charCodeAt(0))).toEqual([
      0x89, 0x50, 0x4e, 0x47,
    ])
  })

  it('clips drawing until the clip region is cleared', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(0, 0, 255)),
        selectObject(1),
        intersectClipRect(10, 10, 50, 50),
        rectangle(0, 0, 100, 100),
        clearClipRegion(),
        selectClipRect(20, 20, 80, 80),
        rectangle(10, 10, 20, 20),
      ]),
    )
    const document = parse(svg)

    const clips = all(document, 'clipPath')
    expect(clips).toHaveLength(2)
    expect(clips[0]!.firstElementChild!.getAttribute('width')).toBe('40')
    expect(clips[1]!.firstElementChild!.getAttribute('width')).toBe('60')
    expect(all(document, 'g').some((node) => node.hasAttribute('clip-path'))).toBe(true)
    expect(all(document, 'rect')).toHaveLength(4)
  })

  it('restores saved objects and colours', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(255, 0, 0)),
        createBrushIndirect(2, emfColor(0, 255, 0)),
        selectObject(1),
        saveDc(),
        selectObject(2),
        rectangle(0, 0, 10, 10),
        restoreDc(-1),
        rectangle(20, 20, 30, 30),
      ]),
    )
    const document = parse(svg)
    const rects = all(document, 'rect')

    expect(rects[0]!.getAttribute('fill')).toBe('#00ff00')
    expect(rects[1]!.getAttribute('fill')).toBe('#ff0000')
  })

  it('returns null for malformed or truncated metafiles', () => {
    expect(emfToSvg(new Uint8Array([1, 2, 3]))).toBeNull()
    const good = buildEmf(bounds, [rectangle(0, 0, 10, 10)])
    const badSignature = good.slice()
    badSignature[40] = 0
    expect(emfToSvg(badSignature)).toBeNull()
    expect(emfToSvg(good.slice(0, good.length - 4))).toBeNull()
    const withoutEof = good.slice(0, good.length - 20)
    expect(emfToSvg(withoutEof)).toBeNull()
    const badBounds = buildEmf({ left: 10, top: 10, right: 10, bottom: 10 }, [])
    expect(emfToSvg(badBounds)).toBeNull()
    const corruptRecord = buildEmf(bounds, [rectangle(0, 0, 10, 10)])
    corruptRecord[92] = 0xff
    corruptRecord[93] = 0xff
    corruptRecord[94] = 0xff
    corruptRecord[95] = 0x7f
    expect(emfToSvg(corruptRecord)).toBeNull()
  })

  it('returns a valid SVG data URL for a workbook picture', () => {
    const dataUrl = emfToSvgDataUrl(
      buildEmf(bounds, [createBrushIndirect(1, emfColor(1, 2, 3)), selectObject(1), deleteObject(1)]),
    )
    expect(dataUrl?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const svg = atob(dataUrl!.slice('data:image/svg+xml;base64,'.length))
    expect(svg).toContain('<svg')
  })
})

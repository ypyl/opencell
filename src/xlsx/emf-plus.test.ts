import { describe, expect, it } from 'vitest'
import {
  buildEmf,
  createBrushIndirect,
  emfColor,
  emfPlusBrushObject,
  emfPlusClear,
  emfPlusColor,
  emfPlusComment,
  emfPlusDrawEllipse,
  emfPlusDrawImage,
  emfPlusDrawLines,
  emfPlusDrawPath,
  emfPlusDrawString,
  emfPlusEnd,
  emfPlusFillPath,
  emfPlusFillPolygon,
  emfPlusFillRects,
  emfPlusFontObject,
  emfPlusGetDC,
  emfPlusHeader,
  emfPlusPathObject,
  emfPlusPenObject,
  emfPlusPngImageObject,
  emfPlusRecord,
  emfPlusResetClip,
  emfPlusRestore,
  emfPlusSave,
  emfPlusSetClipRect,
  emfPlusSetWorldTransform,
  rectangle,
  selectObject,
} from '../test/emf-builder'
import { emfToSvg } from './emf'

const bounds = { left: 0, top: 0, right: 100, bottom: 100 }
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  ),
  (character) => character.charCodeAt(0),
)

function parse(svg: string | null): Document {
  expect(svg).not.toBeNull()
  return new DOMParser().parseFromString(svg!, 'image/svg+xml')
}

function all(document: Document, name: string): Element[] {
  return [...document.getElementsByTagName('*')].filter((node) => node.localName === name)
}

describe('the EMF+ decoder', () => {
  it('draws EMF+ shapes and text from the extension records', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(9, emfColor(18, 52, 86)),
        selectObject(9),
        rectangle(0, 0, 10, 10),
        emfPlusComment([
          emfPlusHeader(),
          emfPlusBrushObject(0, emfPlusColor(0, 128, 0)),
          emfPlusPenObject(1, emfPlusColor(255, 0, 0), 2),
          emfPlusFontObject(2, 18, { weight: 700, italic: true }),
          emfPlusFillPolygon(
            0,
            [
              { x: 10, y: 10 },
              { x: 40, y: 10 },
              { x: 25, y: 35 },
            ],
            { compressed: true },
          ),
          emfPlusDrawLines(
            1,
            [
              { x: 50, y: 50 },
              { x: 80, y: 50 },
              { x: 80, y: 80 },
            ],
            { compressed: true, closed: true },
          ),
          emfPlusDrawString(
            2,
            emfPlusColor(0, 0, 255),
            { left: 10, top: 60, right: 90, bottom: 90 },
            'A & <B>',
          ),
          emfPlusClear(emfPlusColor(255, 255, 255, 0)),
          emfPlusEnd(),
        ]),
      ]),
    )
    const document = parse(svg)
    const paths = all(document, 'path')
    const text = all(document, 'text')[0]!

    expect(svg).toContain('fill="#008000"')
    expect(svg).not.toContain('#123456')
    expect(paths[0]!.getAttribute('d')).toContain('M10 10 L40 10 L25 35 Z')
    expect(paths[1]!.getAttribute('stroke')).toBe('#ff0000')
    expect(paths[1]!.getAttribute('stroke-width')).toBe('2')
    expect(paths[1]!.getAttribute('fill')).toBe('none')
    expect(text.textContent).toBe('A & <B>')
    expect(text.getAttribute('fill')).toBe('#0000ff')
    expect(text.getAttribute('font-size')).toBe('18')
    expect(text.getAttribute('font-weight')).toBe('700')
    expect(text.getAttribute('font-style')).toBe('italic')
  })

  it('uses the GDI records when EMF+ carries no drawing', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(255, 0, 0)),
        selectObject(1),
        rectangle(10, 10, 90, 90),
        emfPlusComment([emfPlusHeader(), emfPlusGetDC(), emfPlusEnd()]),
      ]),
    )
    const document = parse(svg)

    expect(all(document, 'rect')).toHaveLength(1)
    expect(all(document, 'rect')[0]!.getAttribute('fill')).toBe('#ff0000')
  })

  it('ignores malformed EMF+ records and keeps the GDI picture', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        createBrushIndirect(1, emfColor(255, 0, 0)),
        selectObject(1),
        rectangle(10, 10, 90, 90),
        emfPlusComment([emfPlusRecord(0x4001, 1, [1, 2])]),
      ]),
    )
    const document = parse(svg)

    expect(all(document, 'rect')).toHaveLength(1)
    expect(all(document, 'rect')[0]!.getAttribute('fill')).toBe('#ff0000')
  })

  it('draws EMF+ paths, images, transforms, saved states and clipping', () => {
    const svg = emfToSvg(
      buildEmf(bounds, [
        emfPlusComment([
          emfPlusHeader(),
          emfPlusPathObject(0, [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }], [0, 1, 0x81], {
            compressed: true,
          }),
          emfPlusPenObject(1, emfPlusColor(255, 0, 0), 1),
          emfPlusPngImageObject(2, PNG),
          emfPlusSave(5),
          emfPlusSetWorldTransform(2, 0, 0, 2, 10, 10),
          emfPlusSetClipRect({ left: 0, top: 0, right: 100, bottom: 100 }),
          emfPlusFillRects(emfPlusColor(0, 0, 255), [{ left: 0, top: 0, right: 10, bottom: 10 }], {
            inline: true,
            compressed: true,
          }),
          emfPlusRestore(5),
          emfPlusResetClip(),
          emfPlusFillPath(0, emfPlusColor(0, 128, 0), true),
          emfPlusDrawPath(0, 1),
          emfPlusDrawImage(2, { left: 30, top: 30, right: 50, bottom: 50 }, true),
          emfPlusDrawEllipse(1, { left: 60, top: 60, right: 90, bottom: 90 }, { compressed: true }),
          emfPlusEnd(),
        ]),
      ]),
    )
    const document = parse(svg)

    expect(svg).toContain('fill="#008000"')
    expect(svg).toContain('fill="none" stroke="#ff0000"')
    expect(svg).toContain('x="10" y="10" width="20" height="20"')
    expect(svg).toContain('viewBox="0 0 100 100"')
    expect(all(document, 'clipPath')).toHaveLength(1)
    expect(all(document, 'image')[0]!.getAttribute('href')?.startsWith('data:image/png;base64,')).toBe(true)
    expect(all(document, 'image')[0]!.getAttribute('x')).toBe('30')
    expect(all(document, 'ellipse')).toHaveLength(1)
    expect(all(document, 'ellipse')[0]!.getAttribute('cx')).toBe('75')
  })
})

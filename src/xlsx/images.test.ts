import { describe, expect, it } from 'vitest'
import {
  buildEmf,
  createBrushIndirect,
  emfColor,
  rectangle,
  selectObject,
} from '../test/emf-builder'
import {
  buildWmf,
  createBrushIndirect as createWmfBrush,
  polygon,
  selectObject as selectWmfObject,
  wmfColor,
} from '../test/wmf-builder'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

/** A one pixel transparent png. */
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  ),
  (character) => character.charCodeAt(0),
)

const worksheet =
  '<?xml version="1.0"?><worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>' +
  '<drawing r:id="rId1"/></worksheet>'

const drawing = (anchor: string) =>
  '<?xml version="1.0"?>' +
  '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  anchor +
  '</xdr:wsDr>'

const twoCell = (from: string, to: string) =>
  `<xdr:twoCellAnchor><xdr:from>${from}</xdr:from><xdr:to>${to}</xdr:to>` +
  '<xdr:pic><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill></xdr:pic></xdr:twoCellAnchor>'

const corner = (column: number, row: number) =>
  `<xdr:col>${column}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff>`

function workbookWith(anchor: string, media = 'xl/media/image1.png', bytes: Uint8Array = PNG) {
  const name = media.slice(media.lastIndexOf('/') + 1)

  return buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/worksheets/sheet1.xml': worksheet,
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
        '</Relationships>',
      'xl/drawings/drawing1.xml': drawing(anchor),
      'xl/drawings/_rels/drawing1.xml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>` +
        '</Relationships>',
      [media]: bytes,
    },
  })
}

describe('reading pictures', () => {
  it('refuses a drawing part that declares an external entity', async () => {
    const bytes = buildWorkbook([{ name: 'S' }], {
      parts: {
        'xl/worksheets/sheet1.xml': worksheet,
        'xl/worksheets/_rels/sheet1.xml.rels':
          '<?xml version="1.0"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
          '</Relationships>',
        'xl/drawings/drawing1.xml':
          '<?xml version="1.0"?>' +
          '<!DOCTYPE xdr:wsDr [<!ENTITY e SYSTEM "file:///etc/passwd">]>' +
          '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"/>',
      },
    })

    await expect(readXlsx(bytes)).rejects.toThrow(/external entity/)
  })

  it('skips a picture anchored at an impossible coordinate', async () => {
    const workbook = await readXlsx(workbookWith(twoCell(corner(1000000000, 0), corner(2, 2))))

    expect(workbook.sheets[0].images).toHaveLength(0)
  })

  it('draws a picture where the file anchors it', async () => {
    const workbook = await readXlsx(workbookWith(twoCell(corner(1, 1), corner(2, 2))))
    const image = workbook.sheets[0].images[0]

    expect(workbook.sheets[0].images).toHaveLength(1)
    expect(image.fromRow).toBe(2)
    expect(image.fromColumn).toBe(2)
    expect(image.x).toBe(64)
    expect(image.y).toBe(24)
    expect(image.src?.startsWith('data:image/png;base64,')).toBe(true)
  })

  it('draws a picture at the size the file gives it', async () => {
    const workbook = await readXlsx(workbookWith(twoCell(corner(1, 1), corner(3, 4))))
    const image = workbook.sheets[0].images[0]

    expect(image.width).toBe(128)
    expect(image.height).toBe(72)
  })

  it('a cropped picture keeps only the part the file asks for', async () => {
    const cropped = twoCell(corner(1, 1), corner(2, 2)).replace(
      '<xdr:pic>',
      '<xdr:pic><xdr:blipFill><a:srcRect l="10000" t="20000" r="15000" b="5000"/></xdr:blipFill>',
    )
    const workbook = await readXlsx(workbookWith(cropped))
    const image = workbook.sheets[0].images[0]

    expect(image.crop).toEqual({ left: 0.1, top: 0.2, right: 0.15, bottom: 0.05 })
  })

  it('keeps the whole picture when the file asks for no crop', async () => {
    const workbook = await readXlsx(workbookWith(twoCell(corner(1, 1), corner(2, 2))))

    expect(workbook.sheets[0].images[0].crop).toBeNull()
  })

  it('skips a picture in a format the browser cannot draw', async () => {
    const workbook = await readXlsx(
      workbookWith(twoCell(corner(1, 1), corner(2, 2)), 'xl/media/image1.tif'),
    )

    expect(workbook.sheets[0].images).toHaveLength(1)
    expect(workbook.sheets[0].images[0].src).toBeNull()
    expect(workbook.sheets[0].cells.size).toBe(1)
  })

  it('draws an EMF picture anchored in a modern worksheet', async () => {
    const emf = buildEmf({ left: 0, top: 0, right: 100, bottom: 100 }, [
      createBrushIndirect(1, emfColor(255, 0, 0)),
      selectObject(1),
      rectangle(10, 20, 90, 80),
    ])
    const workbook = await readXlsx(
      workbookWith(twoCell(corner(1, 1), corner(2, 2)), 'xl/media/image1.emf', emf),
    )
    const image = workbook.sheets[0].images[0]!

    expect(image.src?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const svg = atob(image.src!.split(',')[1]!)
    expect(svg).toContain('viewBox="0 0 100 100"')
    expect(svg).toContain('fill="#ff0000"')
    expect(svg).toContain('<rect')
    expect(image.x).toBe(64)
    expect(image.y).toBe(24)
  })

  it('draws a WMF picture anchored in a modern worksheet', async () => {
    const wmf = buildWmf({ left: 0, top: 0, right: 100, bottom: 100 }, [
      createWmfBrush(wmfColor(0, 128, 0)),
      selectWmfObject(0),
      polygon([
        { x: 10, y: 10 },
        { x: 80, y: 10 },
        { x: 40, y: 70 },
      ]),
    ])
    const workbook = await readXlsx(
      workbookWith(twoCell(corner(1, 1), corner(2, 2)), 'xl/media/image1.wmf', wmf),
    )
    const image = workbook.sheets[0].images[0]!

    expect(image.src?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const svg = atob(image.src!.split(',')[1]!)
    expect(svg).toContain('viewBox="0 0 100 100"')
    expect(svg).toContain('fill="#008000"')
    expect(svg).toContain('<path')
    expect(image.x).toBe(64)
    expect(image.y).toBe(24)
  })

  it('skips a WMF picture that cannot be decoded', async () => {
    const workbook = await readXlsx(
      workbookWith(
        twoCell(corner(1, 1), corner(2, 2)),
        'xl/media/image1.wmf',
        Uint8Array.from([1, 2, 3, 4]),
      ),
    )

    expect(workbook.sheets[0].images).toHaveLength(1)
    expect(workbook.sheets[0].images[0].src).toBeNull()
    expect(workbook.sheets[0].cells.size).toBe(1)
  })

  it('skips an EMF picture that cannot be decoded', async () => {
    const workbook = await readXlsx(
      workbookWith(
        twoCell(corner(1, 1), corner(2, 2)),
        'xl/media/image1.emf',
        Uint8Array.from([1, 2, 3, 4]),
      ),
    )

    expect(workbook.sheets[0].images).toHaveLength(1)
    expect(workbook.sheets[0].images[0].src).toBeNull()
    expect(workbook.sheets[0].cells.size).toBe(1)
  })

  it('records file drawing order across pictures and shapes', async () => {
    const shapeAnchor =
      `<xdr:twoCellAnchor><xdr:from>${corner(1, 1)}</xdr:from><xdr:to>${corner(2, 2)}</xdr:to>` +
      '<xdr:sp><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' +
      '<a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></xdr:spPr></xdr:sp></xdr:twoCellAnchor>'
    const pictureAnchor = twoCell(corner(1, 1), corner(2, 2))

    const shapeFirst = await readXlsx(workbookWith(shapeAnchor + pictureAnchor))
    expect(shapeFirst.sheets[0].shapes[0].order).toBeLessThan(
      shapeFirst.sheets[0].images[0].order!,
    )

    const pictureFirst = await readXlsx(workbookWith(pictureAnchor + shapeAnchor))
    expect(pictureFirst.sheets[0].images[0].order).toBeLessThan(
      pictureFirst.sheets[0].shapes[0].order!,
    )
  })

  it('reports no pictures for a sheet without a drawing', async () => {
    const workbook = await readXlsx(buildWorkbook([{ name: 'S' }]))

    expect(workbook.sheets[0].images).toEqual([])
  })
})

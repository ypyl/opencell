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

const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  ),
  (character) => character.charCodeAt(0),
)

const worksheet =
  '<?xml version="1.0"?><worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>' +
  '<legacyDrawing r:id="rId1"/></worksheet>'

const shape = (anchor: string, id = 'rId1') =>
  `<v:shape><v:imagedata o:relid="${id}" o:title=""/>` +
  `<x:ClientData ObjectType="Pict"><x:Anchor>\n    ${anchor}</x:Anchor></x:ClientData></v:shape>`

const vml = (shapes: string) =>
  '<?xml version="1.0"?>' +
  '<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:x="urn:schemas-microsoft-com:office:excel"' +
  ' xmlns:o="urn:schemas-microsoft-com:office:office"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  shapes +
  '</xml>'

function workbookWithVml(
  shapes: string,
  media: { name: string; bytes: Uint8Array } = {
    name: 'image1.emf',
    bytes: new Uint8Array([1, 2, 3, 4]),
  },
) {
  return buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/worksheets/sheet1.xml': worksheet,
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/vmlDrawing" Target="../drawings/vmlDrawing1.vml"/>' +
        '</Relationships>',
      'xl/drawings/vmlDrawing1.vml': vml(shapes),
      'xl/drawings/_rels/vmlDrawing1.vml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${media.name}"/>` +
        '</Relationships>',
      [`xl/media/${media.name}`]: media.bytes,
    },
  })
}

describe('a picture anchored in the older VML form', () => {
  it('is read so the sheet can say it was skipped, at the cell the file gives it', async () => {
    const workbook = await readXlsx(workbookWithVml(shape('1, 0, 3, 0, 3, 0, 5, 0')))
    const images = workbook.sheets[0].images

    expect(images).toHaveLength(1)
    expect(images[0].src).toBeNull()
    expect(images[0].fromRow).toBe(4)
    expect(images[0].fromColumn).toBe(2)
  })

  it('is counted once per picture, not once per shape', async () => {
    const workbook = await readXlsx(
      workbookWithVml('<v:shape><x:ClientData ObjectType="Note"/></v:shape>' + shape('0, 0, 0, 0, 1, 0, 1, 0')),
    )

    expect(workbook.sheets[0].images).toHaveLength(1)
  })

  it('draws a VML button with its filled face and centred caption at the anchor', async () => {
    const button =
      `<v:shape o:button="t" fillcolor="buttonFace [67]" strokecolor="windowText [64]" style='position:absolute;width:106.5pt;height:58.5pt'>` +
      `<v:textbox><div style='text-align:center'><font face="Calibri" size="220" color="#000000">Button 1 &quot;y&quot; z</font></div></v:textbox>` +
      `<x:ClientData ObjectType="Button"><x:Anchor>1, 27, 3, 4, 3, 41, 7, 2</x:Anchor></x:ClientData></v:shape>`
    const workbook = await readXlsx(workbookWithVml(button))
    const shapes = workbook.sheets[0].shapes

    expect(shapes).toHaveLength(1)
    expect(shapes[0].kind).toBe('rectangle')
    expect(shapes[0].fromColumn).toBe(2)
    expect(shapes[0].fromRow).toBe(4)
    expect(shapes[0].x).toBe(91)
    expect(shapes[0].y).toBe(76)
    expect(shapes[0].width).toBe(142)
    expect(shapes[0].height).toBe(94)
    expect(shapes[0].fill).toBe('rgb(236, 233, 216)')
    expect(shapes[0].line).toEqual({ color: 'rgb(0, 0, 0)', width: 1 })
    expect(shapes[0].text).toEqual({
      value: 'Button 1 "y" z',
      size: 11,
      bold: false,
      italic: false,
      color: 'rgb(0, 0, 0)',
      align: 'center',
      wrap: false,
    })
  })

  it('reads a VML button whose caption uses an unclosed HTML line break', async () => {
    const button =
      `<v:shape o:button="t" fillcolor="buttonFace [67]" strokecolor="windowText [64]">` +
      `<v:textbox><div style='text-align:center'><font face="Calibri" size="220" color="#000000"><b>Multi<br>Line<br>Text</b></font></div></v:textbox>` +
      `<x:ClientData ObjectType="Button"><x:Anchor>2, 14, 3, 6, 4, 3, 8, 0</x:Anchor></x:ClientData></v:shape>`
    const workbook = await readXlsx(workbookWithVml(button))
    const shapes = workbook.sheets[0].shapes

    expect(shapes).toHaveLength(1)
    expect(shapes[0].kind).toBe('rectangle')
    expect(shapes[0].text?.value).toBe('Multi Line Text')
  })

  it('draws an EMF picture anchored in a legacy VML drawing', async () => {
    const emf = buildEmf({ left: 0, top: 0, right: 100, bottom: 100 }, [
      createBrushIndirect(1, emfColor(0, 128, 0)),
      selectObject(1),
      rectangle(10, 10, 90, 90),
    ])
    const workbook = await readXlsx(
      workbookWithVml(shape('1, 0, 3, 0, 3, 0, 5, 0'), { name: 'image1.emf', bytes: emf }),
    )
    const image = workbook.sheets[0].images[0]!

    expect(image.src?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const svg = atob(image.src!.split(',')[1]!)
    expect(svg).toContain('<rect')
    expect(svg).toContain('fill="#008000"')
    expect(image.fromRow).toBe(4)
    expect(image.fromColumn).toBe(2)
  })

  it('draws a WMF picture anchored in a legacy VML drawing', async () => {
    const wmf = buildWmf({ left: 0, top: 0, right: 100, bottom: 100 }, [
      createWmfBrush(wmfColor(0, 0, 255)),
      selectWmfObject(0),
      polygon([
        { x: 10, y: 10 },
        { x: 90, y: 10 },
        { x: 50, y: 90 },
      ]),
    ])
    const workbook = await readXlsx(
      workbookWithVml(shape('1, 0, 3, 0, 3, 0, 5, 0'), { name: 'image1.wmf', bytes: wmf }),
    )
    const image = workbook.sheets[0].images[0]!

    expect(image.src?.startsWith('data:image/svg+xml;base64,')).toBe(true)
    const svg = atob(image.src!.split(',')[1]!)
    expect(svg).toContain('<path')
    expect(svg).toContain('fill="#0000ff"')
    expect(image.fromRow).toBe(4)
    expect(image.fromColumn).toBe(2)
  })

  it('draws a picture anchored in a legacy VML drawing', async () => {
    const workbook = await readXlsx(
      workbookWithVml(shape('1, 12, 3, 6, 3, 24, 5, 12'), { name: 'image1.png', bytes: PNG }),
    )
    const image = workbook.sheets[0].images[0]!

    expect(image.src?.startsWith('data:image/png;base64,')).toBe(true)
    expect(image.x).toBe(76)
    expect(image.y).toBe(78)
    expect(image.width).toBe(140)
    expect(image.height).toBe(54)
  })

  it('skips an undrawable picture anchored in a legacy VML drawing', async () => {
    const workbook = await readXlsx(
      workbookWithVml(shape('1, 0, 3, 0, 3, 0, 5, 0'), {
        name: 'image1.wmf',
        bytes: Uint8Array.from([1, 2, 3, 4]),
      }),
    )
    const image = workbook.sheets[0].images[0]!

    expect(image).toBeDefined()
    expect(image.src).toBeNull()
    expect(workbook.sheets[0].cells.size).toBe(1)
  })

  it('leaves a sheet with no VML part alone', async () => {
    const workbook = await readXlsx(buildWorkbook([{ name: 'S' }]))

    expect(workbook.sheets[0].images).toEqual([])
  })
})

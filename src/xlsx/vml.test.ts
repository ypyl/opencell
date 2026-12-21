import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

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

function workbookWithVml(shapes: string) {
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
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.emf"/>' +
        '</Relationships>',
      'xl/media/image1.emf': new Uint8Array([1, 2, 3, 4]),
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

  it('leaves a sheet with no VML part alone', async () => {
    const workbook = await readXlsx(buildWorkbook([{ name: 'S' }]))

    expect(workbook.sheets[0].images).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const worksheet =
  '<?xml version="1.0"?><worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>' +
  '<drawing r:id="rId1"/></worksheet>'

const anchor = (from: string, to: string, body: string) =>
  '<xdr:twoCellAnchor>' +
  `<xdr:from><xdr:col>${from}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${to}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
  '<xdr:to><xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  body +
  '</xdr:twoCellAnchor>'

const shape = (preset: string, properties: string, text?: string) =>
  '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="' +
  preset +
  '"><a:avLst/></a:prstGeom>' +
  properties +
  '</xdr:spPr>' +
  (text
    ? '<xdr:txBody><a:bodyPr wrap="none"/><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="1200" b="1">' +
      '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>' +
      text +
      '</a:t></a:r></a:p></xdr:txBody>'
    : '') +
  '</xdr:sp>'

const drawing = (body: string) =>
  '<?xml version="1.0"?>' +
  '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  body +
  '</xdr:wsDr>'

function workbookWith(body: string) {
  return buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/worksheets/sheet1.xml': worksheet,
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
        '</Relationships>',
      'xl/drawings/drawing1.xml': drawing(body),
    },
  })
}

const filled =
  '<a:solidFill><a:srgbClr val="3366FF"/></a:solidFill>' +
  '<a:ln w="19050"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>' +
  '<a:tailEnd type="triangle"/></a:ln>'

describe('reading shapes', () => {
  it('draws a filled shape over the cells it covers', async () => {
    const workbook = await readXlsx(workbookWith(anchor('0', '0', shape('rect', filled, 'Panel'))))
    const [shapeRead] = workbook.sheets[0].shapes

    expect(shapeRead.kind).toBe('rectangle')
    expect(shapeRead.fill).toBe('rgb(51, 102, 255)')
    expect(shapeRead.x).toBe(0)
    expect(shapeRead.y).toBe(0)
  })

  it('draws a shape at the size of the rows and columns it spans', async () => {
    const workbook = await readXlsx(workbookWith(anchor('0', '0', shape('rect', filled))))
    const [shapeRead] = workbook.sheets[0].shapes

    // Three columns of the default ninety-six pixels and three rows of twenty-four.
    expect(shapeRead.width).toBe(128)
    expect(shapeRead.height).toBe(48)
  })

  it('draws the text a shape carries', async () => {
    const workbook = await readXlsx(workbookWith(anchor('0', '0', shape('rect', filled, 'Panel'))))
    const text = workbook.sheets[0].shapes[0].text

    expect(text?.value).toBe('Panel')
    expect(text?.size).toBe(12)
    expect(text?.bold).toBe(true)
    expect(text?.align).toBe('center')
    expect(text?.color).toBe('rgb(255, 255, 255)')
  })

  it('draws a line with an arrowhead at the end the file names', async () => {
    const workbook = await readXlsx(
      workbookWith(anchor('0', '0', shape('line', '<a:noFill/><a:ln w="19050"><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:tailEnd type="triangle"/></a:ln>'))),
    )
    const [shapeRead] = workbook.sheets[0].shapes

    expect(shapeRead.kind).toBe('line')
    expect(shapeRead.tail).toBe(true)
    expect(shapeRead.head).toBe(false)
    expect(shapeRead.line).toEqual({ color: 'rgb(0, 0, 0)', width: 2 })
  })

  it('skips a shape it cannot draw and draws the rest', async () => {
    const workbook = await readXlsx(
      workbookWith(
        anchor('0', '0', shape('star5', filled)) + anchor('3', '3', shape('rect', filled, 'Kept')),
      ),
    )
    const sheet = workbook.sheets[0]

    expect(sheet.shapes).toHaveLength(1)
    expect(sheet.shapes[0].text?.value).toBe('Kept')
    expect(sheet.skippedShapes).toBe(1)
    expect(sheet.cells.size).toBe(1)
  })

  it('draws a rotated snipRoundRect shape with its text and fill', async () => {
    const body = shape('snipRoundRect', filled, 'jobbra 44').replace(
      '<a:xfrm/>',
      '<a:xfrm rot="2640000"/>',
    )
    const workbook = await readXlsx(workbookWith(anchor('0', '0', body)))
    const sheet = workbook.sheets[0]

    expect(sheet.skippedShapes).toBe(0)
    expect(sheet.shapes).toHaveLength(1)
    expect(sheet.shapes[0].kind).toBe('rectangle')
    expect(sheet.shapes[0].rotation).toBe(44)
    expect(sheet.shapes[0].fill).toBe('rgb(51, 102, 255)')
    expect(sheet.shapes[0].text?.value).toBe('jobbra 44')
  })

  it('draws a rotated shape at its own frame when the cell anchor disagrees', async () => {
    const rotated = shape('rect', filled, 'jobbra 45').replace(
      '<a:xfrm/>',
      '<a:xfrm rot="2700000"><a:off x="952500" y="952500"/>' +
        '<a:ext cx="2857500" cy="476250"/></a:xfrm>',
    )
    const workbook = await readXlsx(workbookWith(anchor('0', '0', rotated)))
    const [shapeRead] = workbook.sheets[0].shapes

    // The frame is 100px across and down, 300px wide by 50px tall, over a 128x48 anchor.
    expect(shapeRead.x).toBe(100)
    expect(shapeRead.y).toBe(100)
    expect(shapeRead.width).toBe(300)
    expect(shapeRead.height).toBe(50)
    expect(shapeRead.rotation).toBe(45)
  })

  it('draws a callout with the pointer the adjustments name', async () => {
    const callout =
      '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="callout2"><a:avLst>' +
      '<a:gd name="adj1" fmla="val 100000"/><a:gd name="adj2" fmla="val 0"/>' +
      '<a:gd name="adj3" fmla="val 0"/><a:gd name="adj4" fmla="val 0"/>' +
      '<a:gd name="adj5" fmla="val 200000"/><a:gd name="adj6" fmla="val -50000"/>' +
      '</a:avLst></a:prstGeom>' +
      '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>' +
      '<a:ln w="9525"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></xdr:spPr></xdr:sp>'

    const workbook = await readXlsx(workbookWith(anchor('0', '0', callout)))
    const [shapeRead] = workbook.sheets[0].shapes

    expect(shapeRead.kind).toBe('rectangle')
    expect(shapeRead.pointer).toEqual({ ax: 128, ay: 0, bx: 0, by: 0, tipX: 256, tipY: -24 })
    expect(workbook.sheets[0].skippedShapes).toBe(0)
  })

  it('draws each child of a grouped shape at its own transform', async () => {
    const child = (x: number, label: string) =>
      shape('rect', filled, label).replace(
        '<a:xfrm/>',
        `<a:xfrm><a:off x="${x}" y="100"/><a:ext cx="100" cy="100"/></a:xfrm>`,
      )
    const group =
      '<xdr:grpSp><xdr:grpSpPr><a:xfrm>' +
      '<a:off x="0" y="0"/><a:ext cx="4000000" cy="2000000"/>' +
      '<a:chOff x="100" y="100"/><a:chExt cx="400" cy="200"/>' +
      '</a:xfrm></xdr:grpSpPr>' +
      child(100, 'First') +
      child(300, 'Second') +
      '</xdr:grpSp>'
    const workbook = await readXlsx(workbookWith(anchor('0', '0', group)))
    const shapes = workbook.sheets[0].shapes

    expect(shapes).toHaveLength(2)
    expect(shapes[0].fromRow).toBe(1)
    expect(shapes[0].fromColumn).toBe(1)
    expect(shapes[0].x).toBe(0)
    expect(shapes[0].y).toBe(0)
    expect(shapes[0].width).toBeCloseTo(104.987, 2)
    expect(shapes[0].fill).toBe('rgb(51, 102, 255)')
    expect(shapes[0].text?.value).toBe('First')
    expect(shapes[1].fromRow).toBe(1)
    expect(shapes[1].fromColumn).toBe(4)
    expect(shapes[1].x).toBeCloseTo(209.974, 2)
    expect(shapes[1].text?.value).toBe('Second')
  })

  it('reads per-paragraph alignment and run colours from a shape text box', async () => {
    const body =
      '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' +
      '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></xdr:spPr><xdr:txBody>' +
      '<a:bodyPr wrap="square"/>' +
      '<a:p><a:pPr algn="l"/><a:r><a:rPr sz="1100"><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></a:rPr><a:t>Line 1</a:t></a:r></a:p>' +
      '<a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="1100"><a:solidFill><a:srgbClr val="00FF00"/></a:solidFill></a:rPr><a:t>Line 2</a:t></a:r></a:p>' +
      '<a:p><a:pPr algn="r"/><a:r><a:rPr sz="1100"><a:solidFill><a:srgbClr val="0000FF"/></a:solidFill></a:rPr><a:t>Line 3</a:t></a:r></a:p>' +
      '</xdr:txBody></xdr:sp>'
    const workbook = await readXlsx(workbookWith(anchor('0', '0', body)))
    const text = workbook.sheets[0].shapes[0].text

    expect(text?.value).toBe('Line 1\nLine 2\nLine 3')
    expect(text?.paragraphs?.map((paragraph) => paragraph.align)).toEqual(['left', 'center', 'right'])
    expect(text?.paragraphs?.map((paragraph) => paragraph.runs[0]?.color)).toEqual([
      'rgb(255, 0, 0)',
      'rgb(0, 255, 0)',
      'rgb(0, 0, 255)',
    ])
  })

  it('takes shape fill, line and text colour from its style references', async () => {
    const styled =
      '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="snipRoundRect"><a:avLst/></a:prstGeom></xdr:spPr>' +
      '<xdr:style><a:lnRef idx="2"><a:schemeClr val="accent1"><a:shade val="50000"/></a:schemeClr></a:lnRef>' +
      '<a:fillRef idx="1"><a:schemeClr val="accent1"/></a:fillRef>' +
      '<a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef></xdr:style>' +
      '<xdr:txBody><a:bodyPr wrap="none"/><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="1100"/><a:t>jobbra</a:t></a:r></a:p></xdr:txBody>' +
      '</xdr:sp>'
    const workbook = await readXlsx(workbookWith(anchor('0', '0', styled)))
    const [shapeRead] = workbook.sheets[0].shapes

    expect(shapeRead.fill).toBe('rgb(68, 114, 196)')
    expect(shapeRead.line?.color).toBe('rgb(32, 56, 100)')
    expect(shapeRead.text?.color).toBe('rgb(255, 255, 255)')
  })

  it('skips a shape the file marks hidden without counting it as skipped', async () => {
    const hidden = shape('rect', filled, 'Hidden').replace(
      '<xdr:sp>',
      '<xdr:sp><xdr:nvSpPr><xdr:cNvPr id="1" name="Hidden" hidden="1"/><xdr:cNvSpPr/></xdr:nvSpPr>',
    )
    const workbook = await readXlsx(workbookWith(anchor('0', '0', hidden)))

    expect(workbook.sheets[0].shapes).toEqual([])
    expect(workbook.sheets[0].skippedShapes).toBe(0)
  })

  it('reads no shapes for a sheet without a drawing', async () => {
    const workbook = await readXlsx(buildWorkbook([{ name: 'S' }]))

    expect(workbook.sheets[0].shapes).toEqual([])
    expect(workbook.sheets[0].skippedShapes).toBe(0)
  })
})

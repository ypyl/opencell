import { describe, expect, it } from 'vitest'
import { readWorkbook } from '../read'
import { buildXlsbWorkbook, cellText, record, rowRecord, sheetRels } from '../test/xlsb-builder'

const BEGIN_SHEET_DATA = record(0x0091)
const END_SHEET_DATA = record(0x0092)

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const anchor = (body: string) =>
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>2</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  body +
  '</xdr:twoCellAnchor>'

const drawing = (body: string) =>
  '<?xml version="1.0"?>' +
  '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  body +
  '</xdr:wsDr>'

const picture = (embed = 'rIdImg') =>
  anchor(
    '<xdr:pic><xdr:blipFill><a:blip r:embed="' +
      embed +
      '"/></xdr:blipFill></xdr:pic>',
  )

const chart = () =>
  anchor(
    '<xdr:graphicFrame><a:graphic><a:graphicData>' +
      '<c:chart r:id="rIdChart"/>' +
      '</a:graphicData></a:graphic></xdr:graphicFrame>',
  )

const shape = () =>
  anchor(
    '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' +
      '<a:solidFill><a:srgbClr val="3366FF"/></a:solidFill></xdr:spPr></xdr:sp>',
  )

const chartXml =
  '<?xml version="1.0"?>' +
  '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
  '<c:chart><c:plotArea><c:barChart><c:ser>' +
  '<c:val><c:numRef><c:numCache>' +
  '<c:pt idx="0"><c:v>12</c:v></c:pt>' +
  '<c:pt idx="1"><c:v>30</c:v></c:pt>' +
  '<c:pt idx="2"><c:v>18</c:v></c:pt>' +
  '</c:numCache></c:numRef></c:val>' +
  '</c:ser></c:barChart></c:plotArea></c:chart></c:chartSpace>'

function workbookWithDrawing(
  drawingXml: string,
  drawingRels: string,
  extra: Record<string, string | Uint8Array>,
) {
  return buildXlsbWorkbook({
    sheets: [
      {
        name: 'Drawings',
        records: [BEGIN_SHEET_DATA, rowRecord(1), cellText(1, 'under'), END_SHEET_DATA],
      },
    ],
    parts: {
      'xl/worksheets/_rels/sheet1.bin.rels': sheetRels([
        {
          id: 'rIdDraw',
          type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing',
          target: '../drawings/drawing1.xml',
        },
      ]),
      'xl/drawings/drawing1.xml': drawingXml,
      'xl/drawings/_rels/drawing1.xml.rels': drawingRels,
      ...extra,
    },
  })
}

describe('drawings in a binary workbook', () => {
  it('draws a picture, chart and shape anchored in a binary workbook', async () => {
    const bytes = workbookWithDrawing(
      drawing(picture() + chart() + shape()),
      '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>' +
        '<Relationship Id="rIdChart" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>' +
        '</Relationships>',
      {
        'xl/media/image1.png': PNG,
        'xl/charts/chart1.xml': chartXml,
      },
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.images).toHaveLength(1)
    expect(sheet.images[0].src?.startsWith('data:image/png;base64,')).toBe(true)
    expect(sheet.images[0]).toMatchObject({ fromRow: 1, fromColumn: 1 })
    expect(sheet.charts).toHaveLength(1)
    expect(sheet.charts[0]).toMatchObject({ kind: 'bar', series: [[12, 30, 18]], fromRow: 1, fromColumn: 1 })
    expect(sheet.charts[0]!.width).toBeGreaterThan(0)
    expect(sheet.shapes).toHaveLength(1)
    expect(sheet.shapes[0]).toMatchObject({ kind: 'rectangle', fill: 'rgb(51, 102, 255)', x: 0, y: 0 })
    expect(sheet.shapes[0]!.width).toBeGreaterThan(0)
  })

  it('skips an undrawable picture in a binary workbook', async () => {
    const bytes = workbookWithDrawing(
      drawing(picture()),
      '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.emf"/>' +
        '</Relationships>',
      {
        'xl/media/image1.emf': new Uint8Array([1, 2, 3, 4]),
      },
    )

    const sheet = (await readWorkbook(bytes)).sheets[0]

    expect(sheet.images).toHaveLength(1)
    expect(sheet.images[0]!.src).toBeNull()
    expect(sheet.images.filter((image) => !image.src)).toHaveLength(1)
    expect(sheet.cells.size).toBe(1)
  })
})

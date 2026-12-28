import { buildWorkbook } from './workbook-builder'

const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  ),
  (character) => character.charCodeAt(0),
)

const styles = () =>
  '<?xml version="1.0"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>' +
  '<fonts count="2">' +
  '<font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="14"/><color rgb="FFCC0000"/><name val="Georgia"/></font>' +
  '</fonts>' +
  '<fills count="2">' +
  '<fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFFEE88"/></patternFill></fill>' +
  '</fills>' +
  '<borders count="2"><border/><border><bottom style="thin"><color rgb="FF000000"/></bottom></border></borders>' +
  '<cellXfs count="3">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="1" borderId="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0"/>' +
  '</cellXfs>' +
  '<dxfs count="1"><dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFF9999"/></patternFill></fill></dxf></dxfs>' +
  '</styleSheet>'

const sheet =
  '<?xml version="1.0"?>' +
  '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<sheetViews><sheetView><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews>' +
  '<cols><col min="3" max="3" width="8" hidden="1"/></cols>' +
  '<sheetData>' +
  '<row r="1"><c r="A1" s="1" t="inlineStr"><is><t>Quarterly report</t></is></c>' +
  '<c r="B1" s="1"><v>12</v></c></row>' +
  '<row r="2" hidden="1"><c r="A2" t="inlineStr"><is><t>hidden</t></is></c></row>' +
  '<row r="3"><c r="A3" t="inlineStr"><is><t>a label much wider than its column</t></is></c>' +
  '<c r="B3"><v>5</v></c><c r="D3" s="2"><v>45672</v></c></row>' +
  '<row r="4"><c r="A4"><v>20</v></c><c r="B4"><f>SUM(B1:B3)</f><v>17</v></c></row>' +
  '<row r="5"><c r="A5" s="1" t="inlineStr"><is><t>bold and filled</t></is></c></row>' +
  '</sheetData>' +
  '<mergeCells><mergeCell ref="A6:C7"/></mergeCells>' +
  '<conditionalFormatting sqref="A4:A9">' +
  '<cfRule type="cellIs" operator="greaterThan" dxfId="0" priority="1"><formula>10</formula></cfRule>' +
  '</conditionalFormatting>' +
  '<hyperlinks><hyperlink ref="A5" r:id="rId2"/></hyperlinks>' +
  '<drawing r:id="rId1"/>' +
  '</worksheet>'

const drawing =
  '<?xml version="1.0"?>' +
  '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>4</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:pic><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill></xdr:pic>' +
  '</xdr:twoCellAnchor>' +
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>9</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>8</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:graphicFrame><a:graphic><a:graphicData><c:chart r:id="rId3"/></a:graphicData></a:graphic></xdr:graphicFrame>' +
  '</xdr:twoCellAnchor>' +
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>9</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>12</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' +
  '<a:solidFill><a:srgbClr val="3366FF"/></a:solidFill>' +
  '<a:ln w="12700"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></xdr:spPr>' +
  '<xdr:txBody><a:bodyPr wrap="none"/><a:p><a:pPr algn="ctr"/><a:r>' +
  '<a:rPr sz="1200" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr>' +
  '<a:t>Panel</a:t></a:r></a:p></xdr:txBody></xdr:sp>' +
  '</xdr:twoCellAnchor>' +
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>13</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>6</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>15</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="callout2"><a:avLst>' +
  '<a:gd name="adj1" fmla="val 50000"/><a:gd name="adj2" fmla="val 100000"/>' +
  '<a:gd name="adj3" fmla="val 50000"/><a:gd name="adj4" fmla="val 100000"/>' +
  '<a:gd name="adj5" fmla="val 50000"/><a:gd name="adj6" fmla="val 160000"/>' +
  '</a:avLst></a:prstGeom>' +
  '<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>' +
  '<a:ln w="12700"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln></xdr:spPr>' +
  '<xdr:txBody><a:bodyPr wrap="none"/><a:p><a:r><a:rPr sz="1000">' +
  '<a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:rPr>' +
  '<a:t>Pointer</a:t></a:r></a:p></xdr:txBody></xdr:sp>' +
  '</xdr:twoCellAnchor>' +
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>7</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>13</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>9</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>15</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:sp><xdr:spPr><a:xfrm/><a:prstGeom prst="line"><a:avLst/></a:prstGeom>' +
  '<a:noFill/><a:ln w="12700"><a:solidFill><a:srgbClr val="000000"/></a:solidFill>' +
  '<a:tailEnd type="triangle"/></a:ln></xdr:spPr></xdr:sp>' +
  '</xdr:twoCellAnchor>' +
  '</xdr:wsDr>'

const chartPart =
  '<?xml version="1.0"?>' +
  '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
  '<c:chart><c:plotArea><c:barChart><c:ser><c:val><c:numRef><c:numCache>' +
  '<c:pt idx="0"><c:v>12</c:v></c:pt><c:pt idx="1"><c:v>30</c:v></c:pt><c:pt idx="2"><c:v>18</c:v></c:pt>' +
  '</c:numCache></c:numRef></c:val></c:ser></c:barChart></c:plotArea></c:chart></c:chartSpace>'

/**
 * One workbook that carries every feature the product draws. The point is not that it
 * is realistic but that a change breaking any two features at once fails here, in CI,
 * where the corpus cannot reach.
 */
export function buildKitchenSink(): Uint8Array {
  return buildWorkbook([{ name: 'Everything' }], {
    parts: {
      'xl/styles.xml': styles(),
      'xl/worksheets/sheet1.xml': sheet,
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.com/report" TargetMode="External"/>' +
        '</Relationships>',
      'xl/drawings/drawing1.xml': drawing,
      'xl/drawings/_rels/drawing1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>' +
        '</Relationships>',
      'xl/media/image1.png': PNG,
      'xl/charts/chart1.xml': chartPart,
    },
  })
}

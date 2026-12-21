import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { tintColor } from './theme'
import { readXlsx } from './read'

const styles =
  '<?xml version="1.0"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></fills>' +
  '<borders count="1"><border/></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>' +
  '<dxfs count="4">' +
  '<dxf><font><b/><color rgb="FFFFFFFF"/></font>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFFF0000"/></patternFill></fill></dxf>' +
  '<dxf><border><bottom style="thin"/></border></dxf>' +
  '<dxf><alignment horizontal="center" vertical="bottom"/></dxf>' +
  '<dxf><alignment horizontal="left" vertical="center"/></dxf>' +
  '</dxfs>' +
  '</styleSheet>'

const themeWithAccent2 = (accent2: string) =>
  '<?xml version="1.0"?>' +
  '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements>' +
  '<a:clrScheme name="Test">' +
  '<a:dk1><a:srgbClr val="000000"/></a:dk1>' +
  '<a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>' +
  '<a:dk2><a:srgbClr val="44546A"/></a:dk2>' +
  '<a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>' +
  '<a:accent1><a:srgbClr val="4472C4"/></a:accent1>' +
  `<a:accent2><a:srgbClr val="${accent2}"/></a:accent2>` +
  '<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3>' +
  '<a:accent4><a:srgbClr val="FFC000"/></a:accent4>' +
  '<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5>' +
  '<a:accent6><a:srgbClr val="70AD47"/></a:accent6>' +
  '<a:hlink><a:srgbClr val="0563C1"/></a:hlink>' +
  '<a:folHlink><a:srgbClr val="954F72"/></a:folHlink>' +
  '</a:clrScheme></a:themeElements></a:theme>'

const table = (options: {
  stripes: boolean
  style?: string | null
  dxf?: boolean
  headerDxf?: number
  dataDxf?: number
}) =>
  '<?xml version="1.0"?>' +
  '<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="T" ref="A1:C6" headerRowCount="1"' +
  (options.dxf
    ? ' headerRowDxfId="0" headerRowBorderDxfId="1"'
    : options.headerDxf !== undefined
      ? ` headerRowDxfId="${options.headerDxf}"`
      : '') +
  (options.dataDxf !== undefined ? ` dataDxfId="${options.dataDxf}"` : '') +
  '>' +
  `<tableStyleInfo${options.style === null ? '' : ` name="${options.style ?? 'TableStyleMedium3'}"`} showRowStripes="${options.stripes ? '1' : '0'}"/>` +
  '</table>'

const workbookWith = (
  options: {
    stripes: boolean
    style?: string | null
    dxf?: boolean
    theme?: string
    headerDxf?: number
    dataDxf?: number
    defaultTableStyle?: string
  } = { stripes: true },
) =>
  buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
    parts: {
      'xl/styles.xml': options.defaultTableStyle
        ? styles.replace(
            '</styleSheet>',
            `<tableStyles count="0" defaultTableStyle="${options.defaultTableStyle}" defaultPivotStyle="PivotStyleLight16"/></styleSheet>`,
          )
        : styles,
      ...(options.theme ? { 'xl/theme/theme1.xml': options.theme } : {}),
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>' +
        '</Relationships>',
      'xl/tables/table1.xml': table(options),
    },
  })

describe('reading a table', () => {
  it("draws a built-in table style's header and bands", async () => {
    const workbook = await readXlsx(workbookWith({ stripes: true, style: 'TableStyleMedium3' }))
    const [read] = workbook.sheets[0].tables

    expect(read.fromRow).toBe(1)
    expect(read.toRow).toBe(6)
    expect(read.fromColumn).toBe(1)
    expect(read.toColumn).toBe(3)
    expect(read.headerFill).toBe('rgb(237, 125, 49)')
    expect(read.headerColor).toBe('rgb(255, 255, 255)')
    expect(read.headerBold).toBe(true)
    expect(read.bandFill).toBe(tintColor('rgb(237, 125, 49)', 0.8))
    expect(read.bandAltFill).toBeNull()
  })

  it("takes a built-in table style's colours from the workbook theme", async () => {
    const workbook = await readXlsx(
      workbookWith({ stripes: true, style: 'TableStyleMedium3', theme: themeWithAccent2('FF0000') }),
    )
    const [read] = workbook.sheets[0].tables

    expect(read.headerFill).toBe('rgb(255, 0, 0)')
    expect(read.bandFill).toBe(tintColor('rgb(255, 0, 0)', 0.8))
  })

  it('draws two lighter tones where a built-in style alternates its bands', async () => {
    const workbook = await readXlsx(workbookWith({ stripes: true, style: 'TableStyleMedium9' }))
    const [read] = workbook.sheets[0].tables

    expect(read.headerFill).toBe('rgb(68, 114, 196)')
    expect(read.bandFill).toBe(tintColor('rgb(68, 114, 196)', 0.6))
    expect(read.bandAltFill).toBe(tintColor('rgb(68, 114, 196)', 0.8))
  })

  it('uses the workbook default style when a table names no style', async () => {
    const workbook = await readXlsx(
      workbookWith({ stripes: true, style: null, defaultTableStyle: 'TableStyleMedium2' }),
    )
    const [read] = workbook.sheets[0].tables

    expect(read.headerFill).toBe('rgb(68, 114, 196)')
    expect(read.headerColor).toBe('rgb(255, 255, 255)')
    expect(read.headerBold).toBe(true)
    expect(read.bandFill).toBe(tintColor('rgb(68, 114, 196)', 0.8))
    expect(read.bandAltFill).toBeNull()
  })

  it('keeps a header fill the table states itself', async () => {
    const workbook = await readXlsx(workbookWith({ stripes: true, style: 'TableStyleMedium3', dxf: true }))
    const [read] = workbook.sheets[0].tables

    expect(read.headerFill).toBe('rgb(255, 0, 0)')
    expect(read.headerColor).toBe('rgb(255, 255, 255)')
    expect(read.headerBold).toBe(true)
    expect(read.bandFill).toBe(tintColor('rgb(237, 125, 49)', 0.8))
  })

  it('falls back to the header dxf for a style it does not know', async () => {
    const workbook = await readXlsx(workbookWith({ stripes: true, style: 'MyStyle', dxf: true }))
    const [read] = workbook.sheets[0].tables

    expect(read.headerFill).toBe('rgb(255, 0, 0)')
    expect(read.headerColor).toBe('rgb(255, 255, 255)')
    expect(read.headerBold).toBe(true)
    expect(read.bandFill).toBe(tintColor('rgb(255, 0, 0)', 0.4))
  })

  it('reads the alignment the table header and data dxfs set', async () => {
    const workbook = await readXlsx(
      workbookWith({ stripes: true, style: 'TableStyleMedium9', headerDxf: 3, dataDxf: 2 }),
    )
    const [read] = workbook.sheets[0].tables

    expect(read.headerAlign).toBe('left')
    expect(read.headerValign).toBe('middle')
    expect(read.dataAlign).toBe('center')
    expect(read.dataValign).toBe('bottom')
  })

  it('has no band when the table does not ask for stripes', async () => {
    const workbook = await readXlsx(workbookWith({ stripes: false, style: 'TableStyleMedium3' }))

    expect(workbook.sheets[0].tables[0].banded).toBe(false)
    expect(workbook.sheets[0].tables[0].bandFill).toBeNull()
    expect(workbook.sheets[0].tables[0].bandAltFill).toBeNull()
  })

  it('reads a workbook-defined table style and its dxf borders', async () => {
    const customStyles =
      '<?xml version="1.0"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="1"><font><sz val="11"/></font></fonts>' +
      '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
      '<borders count="1"><border/></borders>' +
      '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellXfs>' +
      '<dxfs count="4">' +
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></dxf>' +
      '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FFDDEEFF"/></patternFill></fill></dxf>' +
      '<dxf><font><b/><color rgb="FF0000FF"/></font><border><bottom style="thin"><color rgb="FFFF0000"/></bottom></border></dxf>' +
      '<dxf><font><color rgb="FF008000"/></font><border>' +
      '<left style="thin"><color rgb="FF008000"/></left><right style="thin"><color rgb="FF008000"/></right>' +
      '<top style="thin"><color rgb="FF008000"/></top><bottom style="thin"><color rgb="FF008000"/></bottom>' +
      '<vertical style="thin"><color rgb="FF008000"/></vertical><horizontal style="thin"><color rgb="FF008000"/></horizontal>' +
      '</border></dxf>' +
      '</dxfs>' +
      '<tableStyles count="1"><tableStyle name="Customtablestyle" count="4">' +
      '<tableStyleElement type="wholeTable" dxfId="3"/>' +
      '<tableStyleElement type="headerRow" dxfId="2"/>' +
      '<tableStyleElement type="firstRowStripe" dxfId="0"/>' +
      '<tableStyleElement type="secondRowStripe" dxfId="1"/>' +
      '</tableStyle></tableStyles>' +
      '</styleSheet>'
    const customTable =
      '<?xml version="1.0"?><table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="T" ref="A1:C6">' +
      '<tableStyleInfo name="Customtablestyle" showRowStripes="1"/>' +
      '</table>'
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
        parts: {
          'xl/styles.xml': customStyles,
          'xl/worksheets/_rels/sheet1.xml.rels':
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>' +
            '</Relationships>',
          'xl/tables/table1.xml': customTable,
        },
      }),
    )

    const [read] = workbook.sheets[0].tables
    expect(read.headerBold).toBe(true)
    expect(read.headerColor).toBe('rgb(0, 0, 255)')
    expect(read.headerBorder?.bottom).toEqual({ color: 'rgb(255, 0, 0)', width: 1 })
    expect(read.bandFill).toBe('rgb(255, 242, 204)')
    expect(read.bandAltFill).toBe('rgb(221, 238, 255)')
    expect(read.dataColor).toBe('rgb(0, 128, 0)')
    expect(read.tableBorder?.left).toEqual({ color: 'rgb(0, 128, 0)', width: 1 })
    expect(read.verticalBorder).toEqual({ color: 'rgb(0, 128, 0)', width: 1 })
    expect(read.horizontalBorder).toEqual({ color: 'rgb(0, 128, 0)', width: 1 })
  })

  it('reports no tables for a sheet without one', async () => {
    const workbook = await readXlsx(buildWorkbook([{ name: 'S' }]))

    expect(workbook.sheets[0].tables).toEqual([])
  })
})

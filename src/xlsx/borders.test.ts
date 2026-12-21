import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const styles =
  '<?xml version="1.0"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="1"><fill><patternFill patternType="none"/></fill></fills>' +
  '<borders count="4">' +
  '<border/>' +
  '<border><bottom style="dashed"><color rgb="FF000000"/></bottom></border>' +
  '<border><top style="dotted"><color rgb="FF000000"/></top></border>' +
  '<border><left style="double"><color rgb="FF000000"/></left><right style="medium"><color rgb="FF000000"/></right></border>' +
  '</borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="4">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="1"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="2"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="3"/>' +
  '</cellXfs>' +
  '</styleSheet>'

describe('reading border styles', () => {
  it('keeps the line style each border names', async () => {
    const workbook = await readXlsx(
      buildWorkbook(
        [
          {
            name: 'S',
            rows:
              '<row r="1"><c r="A1" s="1"><v>1</v></c><c r="B1" s="2"><v>2</v></c><c r="C1" s="3"><v>3</v></c></row>',
          },
        ],
        { parts: { 'xl/styles.xml': styles } },
      ),
    )
    const sheet = workbook.sheets[0]
    const styleOf = (key: string) => workbook.styles[sheet.cells.get(key)!.style]

    expect(styleOf('1:1').border.bottom).toMatchObject({ width: 1, dash: 'dashed' })
    expect(styleOf('1:2').border.top).toMatchObject({ width: 1, dash: 'dotted' })
    expect(styleOf('1:3').border.left).toMatchObject({ width: 3, dash: 'double' })
    // A solid rule carries no dash.
    expect(styleOf('1:3').border.right).toEqual({ color: 'rgb(0, 0, 0)', width: 2 })
  })
})

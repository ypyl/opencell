import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const sheet = (ref: string) =>
  `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<sheetData><row r="1"><c r="${ref}" t="s"><v>0</v></c></row></sheetData></worksheet>`

const workbook = (item: string, ref = 'A1') =>
  buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/sharedStrings.xml':
        '<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        item +
        '</sst>',
      'xl/worksheets/sheet1.xml': sheet(ref),
    },
  })

describe('reading a rich text cell', () => {
  it('keeps each run with the typeface it states', async () => {
    const result = await readXlsx(
      workbook(
        '<si><r><rPr><b/><color rgb="FFFF0000"/><sz val="14"/></rPr><t>Bold red </t></r>' +
          '<r><rPr><i/></rPr><t>italic</t></r></si>',
      ),
    )
    const cell = result.sheets[0].cells.get('1:1')

    expect(cell?.display).toBe('Bold red italic')
    expect(cell?.runs).toHaveLength(2)
    expect(cell?.runs?.[0]).toMatchObject({ text: 'Bold red ', bold: true, color: 'rgb(255, 0, 0)', size: 14 })
    expect(cell?.runs?.[1]).toMatchObject({ text: 'italic', italic: true })
  })

  it('keeps no runs for a plain string', async () => {
    const result = await readXlsx(workbook('<si><t>plain</t></si>'))
    const cell = result.sheets[0].cells.get('1:1')

    expect(cell?.display).toBe('plain')
    expect(cell?.runs).toBeUndefined()
  })

  it('keeps the runs of an inline rich text cell', async () => {
    const bytes = buildWorkbook(
      [
        {
          name: 'S',
          rows:
            '<row r="1"><c r="A1" t="inlineStr"><is>' +
            '<r><rPr><b/><color rgb="FFFF0000"/><sz val="14"/></rPr><t>Bold red </t></r>' +
            '<r><rPr><i/></rPr><t>italic</t></r>' +
            '</is></c></row>',
        },
      ],
    )
    const cell = (await readXlsx(bytes)).sheets[0].cells.get('1:1')

    expect(cell?.display).toBe('Bold red italic')
    expect(cell?.runs).toHaveLength(2)
    expect(cell?.runs?.[0]).toMatchObject({ text: 'Bold red ', bold: true, color: 'rgb(255, 0, 0)', size: 14 })
    expect(cell?.runs?.[1]).toMatchObject({ text: 'italic', italic: true })
  })
})

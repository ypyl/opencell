import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from '../xlsx/read'
import { Grid } from './Grid'

const sheetWith = (item: string) =>
  buildWorkbook([{ name: 'S' }], {
    parts: {
      'xl/sharedStrings.xml':
        '<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        item +
        '</sst>',
      'xl/worksheets/sheet1.xml':
        '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row></sheetData></worksheet>',
    },
  })

describe('a rich text cell', () => {
  it('draws each run of a cell in the font that run states', async () => {
    const workbook = await readXlsx(
      sheetWith(
        '<si><r><rPr><b/><sz val="14"/><color rgb="FFFF0000"/></rPr><t>Bold red </t></r><r><t>plain</t></r></si>' +
          '<si><t>plain</t></si>',
      ),
    )

    render(
      <Grid
        sheet={workbook.sheets[0]}
        styles={workbook.styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const cell = document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]')!
    const runs = [...cell.querySelectorAll('span span')] as HTMLElement[]
    expect(runs).toHaveLength(2)
    expect(runs[0].textContent).toBe('Bold red ')
    expect(runs[0].style.fontWeight).toBe('600')
    expect(runs[0].style.color).toBe('rgb(255, 0, 0)')
    // 14pt at 100% is 18.67px.
    expect(runs[0].style.fontSize).toBe('18.6667px')
    expect(runs[1].textContent).toBe('plain')
    expect(runs[1].style.fontWeight).toBe('')
  })

  it('draws a plain string as one piece of text', async () => {
    const workbook = await readXlsx(sheetWith('<si><t>one</t></si><si><t>plain</t></si>'))

    render(
      <Grid
        sheet={workbook.sheets[0]}
        styles={workbook.styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    const cell = document.querySelector('[data-testid="cell"][data-row="1"][data-column="2"]')!
    expect(cell.textContent).toBe('plain')
    expect(cell.querySelectorAll('span span')).toHaveLength(0)
  })
})

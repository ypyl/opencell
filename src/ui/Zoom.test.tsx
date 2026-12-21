import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from '../xlsx/read'
import { Grid } from './Grid'

const book = (view: string) =>
  buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
    parts: {
      'xl/worksheets/sheet1.xml':
        '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetViews><sheetView workbookViewId="0"${view}/></sheetViews>` +
        '<sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
    },
  })

const cellOf = async (view: string) => {
  const workbook = await readXlsx(book(view))
  render(
    <Grid sheet={workbook.sheets[0]} styles={workbook.styles} assumedViewport={{ width: 600, height: 400 }} />,
  )
  const cell = document.querySelector('[data-testid="cell"][data-row="1"][data-column="1"]') as HTMLElement
  return { width: cell.style.width, fontSize: cell.style.fontSize }
}

describe('a sheet and its saved zoom', () => {
  it('draws a sheet at the zoom its file saves', async () => {
    // A default column of 96 pixels at 120% is 115.2, and 11pt text becomes 17.6px.
    expect(await cellOf(' zoomScale="120"')).toEqual({ width: '76.8px', fontSize: '17.6px' })
  })

  it('draws a sheet that saves no zoom at full size', async () => {
    expect(await cellOf('')).toEqual({ width: '64px', fontSize: '14.6667px' })
  })
})

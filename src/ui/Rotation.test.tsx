import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from '../xlsx/read'
import { Grid } from './Grid'

const styles = (rotation: number) =>
  '<?xml version="1.0"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFC0C0C0"/></patternFill></fill></fills>' +
  '<borders count="1"><border/></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>' +
  `<xf numFmtId="0" fontId="0" fillId="1" borderId="0" applyFill="1" applyAlignment="1">` +
  `<alignment textRotation="${rotation}"/></xf></cellXfs>` +
  '</styleSheet>'

const sheet = (rotation = 45) =>
  buildWorkbook(
    [
      {
        name: 'S',
        rows:
          '<row r="1"><c r="A1" s="1" t="inlineStr"><is><t>turned</t></is></c>' +
          '<c r="B1"><v>2</v></c></row>',
      },
    ],
    { parts: { 'xl/styles.xml': styles(rotation) } },
  )

const span = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"] span`,
  ) as HTMLElement | null

describe('a cell whose text is turned', () => {
  it('draws a turned label at the angle the file gives it', async () => {
    const workbook = await readXlsx(sheet())
    const style = workbook.styles[workbook.sheets[0].cells.get('1:1')?.style ?? 0]

    render(
      <Grid
        sheet={workbook.sheets[0]}
        styles={workbook.styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(style.rotation).toBe(45)
    // CSS counts clockwise and the file counts the other way round.
    expect(span(1, 1)?.style.transform).toBe('rotate(-45deg)')
    // A column-wide box would turn into a box three times the row's height and be
    // clipped to a slice, so the span is only as wide as its text.
    expect(span(1, 1)?.style.width).toBe('max-content')
    expect(span(1, 1)?.style.flexShrink).toBe('0')
    // The fill stays on the cell, not on the turned text.
    const cell = document.querySelector(
      '[data-testid="cell"][data-row="1"][data-column="1"]',
    ) as HTMLElement
    expect(cell.style.transform).toBe('')
    expect(cell.style.overflow).toBe('visible')
    expect(cell.style.backgroundColor || getComputedStyle(cell).backgroundColor).toBe(
      'rgb(192, 192, 192)',
    )
  })

  it('draws a vertical turned label bottom to top in full', async () => {
    const workbook = await readXlsx(sheet(90))
    const style = workbook.styles[workbook.sheets[0].cells.get('1:1')?.style ?? 0]

    render(
      <Grid
        sheet={workbook.sheets[0]}
        styles={workbook.styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(style.rotation).toBe(90)
    expect(span(1, 1)?.style.writingMode).toBe('sideways-lr')
    expect(span(1, 1)?.style.transform).toBe('')
    expect(span(1, 1)?.style.width).toBe('max-content')
    expect(span(1, 1)?.style.flexShrink).toBe('0')
  })

  it('draws a clockwise vertical turned label top to bottom', async () => {
    const workbook = await readXlsx(sheet(180))

    render(
      <Grid
        sheet={workbook.sheets[0]}
        styles={workbook.styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(workbook.styles[workbook.sheets[0].cells.get('1:1')?.style ?? 0].rotation).toBe(-90)
    expect(span(1, 1)?.style.writingMode).toBe('vertical-rl')
    expect(span(1, 1)?.style.transform).toBe('')
  })

  it('draws a cell with no turn flat', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="B1"><v>2</v></c></row>' }]),
    )

    render(
      <Grid
        sheet={workbook.sheets[0]}
        styles={workbook.styles}
        assumedViewport={{ width: 600, height: 400 }}
      />,
    )

    expect(span(1, 2)?.style.transform).toBe('')
  })
})

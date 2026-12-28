import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const drawing = () =>
  '<?xml version="1.0"?>' +
  '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
  ' xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
  ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
  '<xdr:twoCellAnchor>' +
  '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>' +
  '<xdr:to><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>8</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>' +
  '<xdr:graphicFrame><a:graphic><a:graphicData>' +
  '<c:chart r:id="rId1"/>' +
  '</a:graphicData></a:graphic></xdr:graphicFrame>' +
  '</xdr:twoCellAnchor></xdr:wsDr>'

const chartPart = (kind: 'bar' | 'pie' | 'line' | 'area', withChrome = false) => {
  const tag = kind === 'bar' ? 'c:barChart' : kind === 'pie' ? 'c:pieChart' : kind === 'line' ? 'c:lineChart' : 'c:areaChart'
  return (
    '<?xml version="1.0"?>' +
    '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
    ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
    '<c:chart><c:plotArea>' +
    `<${tag}>` +
    '<c:ser>' +
    (withChrome ? '<c:tx><c:strRef><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>test_2000_230Pages.odt</c:v></c:pt></c:strCache></c:strRef></c:tx>' : '') +
    '<c:val><c:numRef><c:numCache>' +
    '<c:pt idx="0"><c:v>12</c:v></c:pt>' +
    '<c:pt idx="1"><c:v>30</c:v></c:pt>' +
    '<c:pt idx="2"><c:v>18</c:v></c:pt>' +
    '</c:numCache></c:numRef></c:val>' +
    (withChrome
      ? '<c:cat><c:numRef><c:numCache>' +
        '<c:pt idx="0"><c:v>100</c:v></c:pt>' +
        '<c:pt idx="1"><c:v>200</c:v></c:pt>' +
        '<c:pt idx="2"><c:v>300</c:v></c:pt>' +
        '</c:numCache></c:numRef></c:cat>'
      : '') +
    '</c:ser>' +
    `</${tag}>` +
    '</c:plotArea></c:chart></c:chartSpace>'
  )
}

function workbookWith(
  kind: 'bar' | 'pie' | 'line' | 'area',
  withChrome = false,
  chartXml?: string,
) {
  return buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
    parts: {
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
        '</Relationships>',
      'xl/drawings/drawing1.xml': drawing(),
      'xl/drawings/_rels/drawing1.xml.rels':
        '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>' +
        '</Relationships>',
      'xl/charts/chart1.xml': chartXml ?? chartPart(kind, withChrome),
    },
  })
}

const coloredChart = () =>
  '<?xml version="1.0"?>' +
  '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' +
  ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
  '<c:chart><c:plotArea><c:lineChart>' +
  '<c:ser>' +
  '<c:spPr><a:ln><a:solidFill><a:srgbClr val="C0504D"/></a:solidFill></a:ln></c:spPr>' +
  '<c:val><c:numRef><c:numCache>' +
  '<c:pt idx="0"><c:v>12</c:v></c:pt><c:pt idx="1"><c:v>30</c:v></c:pt>' +
  '</c:numCache></c:numRef></c:val>' +
  '</c:ser>' +
  '<c:ser><c:val><c:numRef><c:numCache>' +
  '<c:pt idx="0"><c:v>5</c:v></c:pt><c:pt idx="1"><c:v>10</c:v></c:pt>' +
  '</c:numCache></c:numRef></c:val></c:ser>' +
  '</c:lineChart></c:plotArea></c:chart></c:chartSpace>'

describe('reading a chart', () => {
  const chartWith = (seriesCount: number, pointCount: number) =>
    '<?xml version="1.0"?>' +
    '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
    '<c:chart><c:plotArea><c:barChart>' +
    Array.from(
      { length: seriesCount },
      () =>
        '<c:ser><c:val><c:numRef><c:numCache>' +
        Array.from(
          { length: pointCount },
          (_, index) => `<c:pt idx="${index}"><c:v>1</c:v></c:pt>`,
        ).join('') +
        '</c:numCache></c:numRef></c:val></c:ser>',
    ).join('') +
    '</c:barChart></c:plotArea></c:chart></c:chartSpace>'

  it('refuses a chart with too many series or points', async () => {
    await expect(readXlsx(workbookWith('bar', false, chartWith(101, 1)))).rejects.toThrow(
      /chart series limit/,
    )
    await expect(readXlsx(workbookWith('bar', false, chartWith(1, 10001)))).rejects.toThrow(
      /chart point limit/,
    )
  })

  it('refuses a scatter chart with too many points', async () => {
    const points = Array.from(
      { length: 10001 },
      (_, index) => `<c:pt idx="${index}"><c:v>${index}</c:v></c:pt>`,
    ).join('')
    const scatter =
      '<?xml version="1.0"?>' +
      '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart><c:plotArea><c:scatterChart><c:ser>' +
      `<c:xVal><c:numRef><c:numCache>${points}</c:numCache></c:numRef></c:xVal>` +
      `<c:yVal><c:numRef><c:numCache>${points}</c:numCache></c:numRef></c:yVal>` +
      '</c:ser></c:scatterChart></c:plotArea></c:chart></c:chartSpace>'

    await expect(readXlsx(workbookWith('bar', false, scatter))).rejects.toThrow(
      /chart point limit/,
    )
  })

  it('skips a chart anchored at an impossible coordinate', async () => {
    const workbook = await readXlsx(
      buildWorkbook([{ name: 'S', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' }], {
        parts: {
          'xl/worksheets/_rels/sheet1.xml.rels':
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>' +
            '</Relationships>',
          'xl/drawings/drawing1.xml': drawing().replace(
            '<xdr:col>4</xdr:col>',
            '<xdr:col>1000000000</xdr:col>',
          ),
          'xl/drawings/_rels/drawing1.xml.rels':
            '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>' +
            '</Relationships>',
          'xl/charts/chart1.xml': chartPart('bar'),
        },
      }),
    )

    expect(workbook.sheets[0].charts).toHaveLength(0)
  })

  it('draws a bar for each cached value', async () => {
    const workbook = await readXlsx(workbookWith('bar'))
    const chart = workbook.sheets[0].charts[0]

    expect(workbook.sheets[0].charts).toHaveLength(1)
    expect(chart.kind).toBe('bar')
    expect(chart.series).toEqual([[12, 30, 18]])
    expect(chart.width).toBeGreaterThan(0)
  })

  it('draws a slice for each cached value', async () => {
    const workbook = await readXlsx(workbookWith('pie'))

    expect(workbook.sheets[0].charts[0].kind).toBe('pie')
    expect(workbook.sheets[0].charts[0].series[0]).toHaveLength(3)
  })

  it("reads a line chart's series", async () => {
    const workbook = await readXlsx(workbookWith('line'))

    expect(workbook.sheets[0].charts[0].kind).toBe('line')
    expect(workbook.sheets[0].charts[0].series).toEqual([[12, 30, 18]])
  })

  it('draws a filled area through each cached value', async () => {
    const workbook = await readXlsx(workbookWith('area'))
    const chart = workbook.sheets[0].charts[0]

    expect(chart.kind).toBe('area')
    expect(chart.series).toEqual([[12, 30, 18]])
  })

  it('draws a point for each cached coordinate', async () => {
    const scatter =
      '<?xml version="1.0"?>' +
      '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart><c:plotArea><c:scatterChart><c:ser>' +
      '<c:tx><c:strRef><c:strCache><c:pt idx="0"><c:v>Points</c:v></c:pt></c:strCache></c:strRef></c:tx>' +
      '<c:xVal><c:numRef><c:numCache>' +
      '<c:pt idx="0"><c:v>1</c:v></c:pt><c:pt idx="1"><c:v>3</c:v></c:pt>' +
      '<c:pt idx="2"><c:v>5</c:v></c:pt></c:numCache></c:numRef></c:xVal>' +
      '<c:yVal><c:numRef><c:numCache>' +
      '<c:pt idx="0"><c:v>10</c:v></c:pt><c:pt idx="1"><c:v>20</c:v></c:pt>' +
      '<c:pt idx="2"><c:v>30</c:v></c:pt></c:numCache></c:numRef></c:yVal>' +
      '</c:ser></c:scatterChart></c:plotArea></c:chart></c:chartSpace>'
    const workbook = await readXlsx(workbookWith('bar', false, scatter))
    const chart = workbook.sheets[0].charts[0]

    expect(chart.kind).toBe('scatter')
    expect(chart.series).toEqual([[10, 20, 30]])
    expect(chart.xValues).toEqual([[1, 3, 5]])
    expect(chart.names).toEqual(['Points'])
  })

  it("draws a closed shape through each category's value", async () => {
    const radar =
      '<?xml version="1.0"?>' +
      '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart><c:plotArea><c:radarChart><c:ser>' +
      '<c:tx><c:v>Score</c:v></c:tx>' +
      '<c:cat><c:strRef><c:strCache>' +
      '<c:pt idx="0"><c:v>A</c:v></c:pt><c:pt idx="1"><c:v>B</c:v></c:pt>' +
      '<c:pt idx="2"><c:v>C</c:v></c:pt></c:strCache></c:strRef></c:cat>' +
      '<c:val><c:numRef><c:numCache>' +
      '<c:pt idx="0"><c:v>12</c:v></c:pt><c:pt idx="1"><c:v>30</c:v></c:pt>' +
      '<c:pt idx="2"><c:v>18</c:v></c:pt></c:numCache></c:numRef></c:val>' +
      '</c:ser></c:radarChart></c:plotArea></c:chart></c:chartSpace>'
    const workbook = await readXlsx(workbookWith('bar', false, radar))
    const chart = workbook.sheets[0].charts[0]

    expect(chart.kind).toBe('radar')
    expect(chart.series).toEqual([[12, 30, 18]])
    expect(chart.categories).toEqual(['A', 'B', 'C'])
    expect(chart.names).toEqual(['Score'])
  })

  it('draws a ring slice for each cached value', async () => {
    const doughnut = chartPart('pie').replace(/pieChart/g, 'doughnutChart')
    const workbook = await readXlsx(workbookWith('bar', false, doughnut))
    const chart = workbook.sheets[0].charts[0]

    expect(chart.kind).toBe('doughnut')
    expect(chart.series).toEqual([[12, 30, 18]])
  })

  it('draws each 3D chart as its flat kind', async () => {
    for (const [tag, kind] of [
      ['bar3DChart', 'bar'],
      ['line3DChart', 'line'],
      ['area3DChart', 'area'],
      ['pie3DChart', 'pie'],
    ] as const) {
      const xml = chartPart('bar').replace(/barChart/g, tag)
      const workbook = await readXlsx(workbookWith('bar', false, xml))
      expect(workbook.sheets[0].charts[0]?.kind).toBe(kind)
    }
  })

  it("leaves a bubble chart's space empty", async () => {
    const bubble =
      '<?xml version="1.0"?>' +
      '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
      '<c:chart><c:plotArea><c:bubbleChart><c:ser>' +
      '<c:xVal><c:numRef><c:numCache><c:pt idx="0"><c:v>1</c:v></c:pt></c:numCache></c:numRef></c:xVal>' +
      '<c:yVal><c:numRef><c:numCache><c:pt idx="0"><c:v>2</c:v></c:pt></c:numCache></c:numRef></c:yVal>' +
      '<c:bubbleSize><c:numRef><c:numCache><c:pt idx="0"><c:v>3</c:v></c:pt></c:numCache></c:numRef></c:bubbleSize>' +
      '</c:ser></c:bubbleChart></c:plotArea></c:chart></c:chartSpace>'
    const workbook = await readXlsx(workbookWith('bar', false, bubble))

    expect(workbook.sheets[0].charts).toEqual([])
    expect(workbook.sheets[0].cells.size).toBe(1)
  })

  it('reads series names and category labels from the cache', async () => {
    const workbook = await readXlsx(workbookWith('bar', true))
    const chart = workbook.sheets[0].charts[0]

    expect(chart.names).toEqual(['test_2000_230Pages.odt'])
    expect(chart.categories).toEqual(['100', '200', '300'])
    // The numeric category cache is labels, not a second set of values.
    expect(chart.series).toEqual([[12, 30, 18]])
  })

  it('reads every plot kind in a combined chart', async () => {
    const line =
      '<c:lineChart><c:ser><c:spPr><a:ln><a:solidFill><a:schemeClr val="accent2"/></a:solidFill></a:ln></c:spPr>' +
      '<c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>13</c:v></c:pt>' +
      '<c:pt idx="1"><c:v>3</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser></c:lineChart>'
    const area =
      '<c:areaChart><c:ser>' +
      '<c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>7</c:v></c:pt>' +
      '<c:pt idx="1"><c:v>9</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser></c:areaChart>'
    const combo = chartPart('bar').replace('</c:plotArea>', `${line}${area}</c:plotArea>`)
    const workbook = await readXlsx(workbookWith('bar', false, combo))
    const chart = workbook.sheets[0].charts[0]

    expect(chart.kind).toBe('bar')
    expect(chart.series).toEqual([[12, 30, 18]])
    expect(chart.extraPlots).toEqual([
      { kind: 'line', series: [[13, 3]], names: [''], colors: ['#ED7D31'] },
      { kind: 'area', series: [[7, 9]], names: [''], colors: ['#4472C4'] },
    ])
  })

  it('reads a stored rich chart title', async () => {
    const title =
      '<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:r><a:t>Quarterly Sales</a:t></a:r></a:p></c:rich></c:tx></c:title>'
    const workbook = await readXlsx(
      workbookWith('bar', false, chartPart('bar').replace('<c:chart>', `<c:chart>${title}`)),
    )

    expect(workbook.sheets[0].charts[0].title).toBe('Quarterly Sales')
  })

  it('reads a cached chart title reference', async () => {
    const title =
      '<c:title><c:tx><c:strRef><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>Linked Title</c:v></c:pt></c:strCache></c:strRef></c:tx></c:title>'
    const workbook = await readXlsx(
      workbookWith('bar', false, chartPart('bar').replace('<c:chart>', `<c:chart>${title}`)),
    )

    expect(workbook.sheets[0].charts[0].title).toBe('Linked Title')
  })

  it('reads the fallback title for an empty chart title element', async () => {
    const title =
      '<c:title><c:txPr><a:p><a:endParaRPr/></a:p></c:txPr></c:title><c:autoTitleDeleted val="0"/>'
    const workbook = await readXlsx(
      workbookWith('bar', false, chartPart('bar').replace('<c:chart>', `<c:chart>${title}`)),
    )

    expect(workbook.sheets[0].charts[0].title).toBe('Chart Title')
  })

  it('reads no title when the chart title is deleted', async () => {
    const workbook = await readXlsx(
      workbookWith(
        'bar',
        false,
        chartPart('bar').replace('<c:chart>', '<c:chart><c:autoTitleDeleted val="1"/>'),
      ),
    )

    expect(workbook.sheets[0].charts[0].title).toBeUndefined()
  })

  it('reads no title when the chart has no title element', async () => {
    const workbook = await readXlsx(workbookWith('bar'))

    expect(workbook.sheets[0].charts[0].title).toBeUndefined()
  })

  it('colors series from the workbook theme and explicit chart colours', async () => {
    const plain = await readXlsx(workbookWith('line'))
    expect(plain.sheets[0].charts[0].palette).toEqual([
      '#4472C4',
      '#ED7D31',
      '#A5A5A5',
      '#FFC000',
      '#5B9BD5',
      '#70AD47',
    ])
    expect(plain.sheets[0].charts[0].colors).toEqual(['#4472C4'])

    const colored = await readXlsx(workbookWith('line', false, coloredChart()))
    expect(colored.sheets[0].charts[0].colors).toEqual(['rgb(192, 80, 77)', '#ED7D31'])
  })
})

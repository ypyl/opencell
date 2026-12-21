import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildWorkbook, type SheetSpec, type WorkbookOptions } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

const originalScrollTo = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTo')

beforeEach(() => {
  Object.defineProperty(Element.prototype, 'scrollTo', {
    configurable: true,
    value(this: Element, options?: ScrollToOptions | number, y?: number) {
      if (typeof options === 'object' && options !== null) {
        if (options.top !== undefined) this.scrollTop = options.top
        if (options.left !== undefined) this.scrollLeft = options.left
      } else if (typeof options === 'number' && typeof y === 'number') {
        this.scrollLeft = options
        this.scrollTop = y
      }
    },
  })
})

afterEach(() => {
  if (originalScrollTo) Object.defineProperty(Element.prototype, 'scrollTo', originalScrollTo)
  else Reflect.deleteProperty(Element.prototype, 'scrollTo')
})

function workbookFile(sheets: SheetSpec[], name = 'book.xlsx', options: WorkbookOptions = {}) {
  return new File([buildWorkbook(sheets, options) as BlobPart], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

const textCell = (ref: string, text: string) =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`

const rowsOf = (rows: Record<number, string>) =>
  Object.entries(rows)
    .map(([row, cells]) => `<row r="${row}">${cells}</row>`)
    .join('')

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null

const searchMatches = () => document.querySelectorAll('[data-search-match="true"]')
const currentMatch = () => document.querySelectorAll('[data-search-current="true"]')
const openSearch = async () => {
  const existing = screen.queryByLabelText('Find')
  if (existing) return existing
  fireEvent.click(screen.getByLabelText('Search'))
  return await screen.findByLabelText('Find')
}
const find = () => screen.getByLabelText('Find')
const count = () => screen.getByTestId('search-count')
const typeQuery = async (query: string) => {
  const input = await openSearch()
  fireEvent.change(input, { target: { value: query } })
}

const stylesWithNumberFormat = `<?xml version="1.0"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="0.00&quot; kg&quot;"/></numFmts>
<fonts count="1"><font><sz val="11"/></font></fonts>
<fills count="1"><fill><patternFill patternType="none"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/></border></borders>
<cellXfs count="2">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  <xf numFmtId="164" fontId="0" fillId="0" borderId="0"/>
</cellXfs>
</styleSheet>`

describe('finding cells by their displayed text', () => {
  it('finds every cell whose text contains the query', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Sheet1',
            rows: rowsOf({ 1: textCell('A1', 'alpha') + textCell('B1', 'alphabet'), 2: textCell('A2', 'beta') }),
          },
        ])}
      />,
    )

    await screen.findByText('alpha', { selector: '[data-testid="cell"] span' })
    await typeQuery('alp')

    await waitFor(() => expect(searchMatches()).toHaveLength(2))
    expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true')
    expect(cell(1, 2)).toHaveAttribute('data-search-match', 'true')
    expect(cell(2, 1)).not.toHaveAttribute('data-search-match')
  })

  it('ignores the case of the query and the cell', async () => {
    render(
      <OpencellViewer
        file={workbookFile([{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'Hello World') }) }])}
      />,
    )

    await screen.findByText('Hello World', { selector: '[data-testid="cell"] span' })
    await typeQuery('hELLo')

    await waitFor(() => expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true'))
  })

  it('finds a cell by the number or date it displays', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [{ name: 'Sheet1', rows: '<row r="1"><c r="A1" s="1"><v>12.5</v></c></row>' }],
          'formatted.xlsx',
          { parts: { 'xl/styles.xml': stylesWithNumberFormat } },
        )}
      />,
    )

    expect(await screen.findByText('12.50 kg', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    await typeQuery('kg')

    await waitFor(() => expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true'))
    expect(cell(1, 1)).toHaveAttribute('data-search-current', 'true')
  })

  it('finds an edited cell by its new value', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'old') + textCell('B1', 'other') }) },
        ])}
      />,
    )

    await screen.findByText('old', { selector: '[data-testid="cell"] span' })
    fireEvent.mouseDown(cell(1, 1)!)
    fireEvent.keyDown(screen.getByTestId('viewport'), { key: 'n' })
    const editor = screen.getByTestId('editor')
    fireEvent.change(editor, { target: { value: 'freshword' } })
    fireEvent.keyDown(editor, { key: 'Enter' })

    await screen.findByText('freshword', { selector: '[data-testid="cell"] span' })
    await typeQuery('fresh')
    await waitFor(() => expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true'))
  })

  it('finds a formula cell by its displayed result', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Sheet1',
            rows: '<row r="1"><c r="A1" t="str"><f>CONCAT("total", " 42")</f><v>total 42</v></c></row>',
          },
        ])}
      />,
    )

    await screen.findByText('total 42', { selector: '[data-testid="cell"] span' })
    await typeQuery('total')
    await waitFor(() => expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true'))

    await typeQuery('CONCAT')
    await waitFor(() => expect(count()).toHaveTextContent('No matches'))
    expect(searchMatches()).toHaveLength(0)
  })

  it('leaves hidden sheets rows and columns out of the matches', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Visible',
            cols: '<col min="2" max="2" width="20" hidden="1"/>',
            rows:
              rowsOf({ 1: textCell('A1', 'alpha') + textCell('B1', 'alpha') }) +
              '<row r="2" hidden="1"><c r="A2" t="inlineStr"><is><t>alpha</t></is></c></row>',
          },
          { name: 'Secret', hidden: true, rows: rowsOf({ 1: textCell('A1', 'alpha') }) },
        ])}
      />,
    )

    await screen.findByText('alpha', { selector: '[data-testid="cell"] span' })
    await typeQuery('alpha')

    await waitFor(() => expect(count()).toHaveTextContent('1 of 1'))
    expect(searchMatches()).toHaveLength(1)
    expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true')
    expect(screen.queryByRole('tab', { name: 'Secret' })).not.toBeInTheDocument()
  })
})

describe('search highlighting', () => {
  const twoSheets = () => [
    { name: 'First', rows: rowsOf({ 1: textCell('A1', 'needle') }) },
    { name: 'Second', rows: rowsOf({ 1: textCell('A1', 'needle') }) },
  ]

  it('highlights every match on the active sheet', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Sheet1',
            rows: rowsOf({ 1: textCell('A1', 'match') + textCell('B1', 'match'), 2: textCell('A2', 'match') }),
          },
        ])}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('match')

    await waitFor(() => expect(searchMatches()).toHaveLength(3))
  })

  it('marks the current match differently from the other matches', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'match') + textCell('B1', 'match') }) },
        ])}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('match')

    await waitFor(() => expect(currentMatch()).toHaveLength(1))
    expect(cell(1, 1)).toHaveAttribute('data-search-current', 'true')
    expect(cell(1, 2)).not.toHaveAttribute('data-search-current')
    expect(cell(1, 1)!.style.boxShadow).not.toBe(cell(1, 2)!.style.boxShadow)
  })

  it("shows the active sheet's matches after switching sheets", async () => {
    render(<OpencellViewer file={workbookFile(twoSheets())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true'))

    fireEvent.click(screen.getByRole('tab', { name: 'Second' }))

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'),
    )
    expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true')
    expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true')
  })

  it('highlights a merged cell whose anchor matches', async () => {
    const merged = workbookFile(
      [{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'merged') }) }],
      'merged.xlsx',
      {
        parts: {
          'xl/worksheets/sheet1.xml':
            '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>merged</t></is></c></row></sheetData>' +
            '<mergeCells count="1"><mergeCell ref="A1:B2"/></mergeCells></worksheet>',
        },
      },
    )
    render(<OpencellViewer file={merged} />)

    const merge = await screen.findByTestId('merge')
    await typeQuery('merged')

    await waitFor(() => expect(merge).toHaveAttribute('data-search-match', 'true'))
    expect(merge).toHaveAttribute('data-search-current', 'true')
  })

  it('keeps host highlights while a search is active', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Sheet1',
            rows: rowsOf({ 1: textCell('A1', 'target') + textCell('B1', 'target') + textCell('C1', 'host') }),
          },
        ])}
        highlights={['Sheet1!C1']}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('target')

    await waitFor(() => expect(cell(1, 1)).toHaveAttribute('data-search-match', 'true'))
    expect(cell(1, 3)).toHaveAttribute('data-highlighted', 'true')
    expect(cell(1, 1)).not.toHaveAttribute('data-highlighted')
  })
})

describe('search navigation', () => {
  const threeMatches = () => [
    {
      name: 'First',
      rows: rowsOf({ 1: textCell('A1', 'needle') + textCell('B1', 'needle') }),
    },
    { name: 'Second', rows: rowsOf({ 1: textCell('A1', 'needle') }) },
  ]

  it('starts at the first match and shows its position', async () => {
    render(<OpencellViewer file={workbookFile(threeMatches())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')

    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('A1'))
    expect(count()).toHaveTextContent('1 of 3')
    expect(cell(1, 1)).toHaveAttribute('data-search-current', 'true')
  })

  it('moves to the next and previous matches', async () => {
    render(<OpencellViewer file={workbookFile(threeMatches())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(count()).toHaveTextContent('1 of 3'))

    fireEvent.click(screen.getByLabelText('Next match'))
    await waitFor(() => expect(count()).toHaveTextContent('2 of 3'))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B1')

    fireEvent.click(screen.getByLabelText('Previous match'))
    await waitFor(() => expect(count()).toHaveTextContent('1 of 3'))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')
  })

  it('wraps from the last match to the first', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'needle') + textCell('B1', 'needle') }) },
        ])}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(count()).toHaveTextContent('1 of 2'))

    fireEvent.keyDown(find(), { key: 'Enter' })
    await waitFor(() => expect(count()).toHaveTextContent('2 of 2'))

    fireEvent.keyDown(find(), { key: 'Enter' })
    await waitFor(() => expect(count()).toHaveTextContent('1 of 2'))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')
  })

  it('switches sheets to reveal a match on another sheet', async () => {
    render(<OpencellViewer file={workbookFile(threeMatches())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(count()).toHaveTextContent('1 of 3'))

    fireEvent.keyDown(find(), { key: 'Enter' })
    await waitFor(() => expect(count()).toHaveTextContent('2 of 3'))
    fireEvent.keyDown(find(), { key: 'Enter' })

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'),
    )
    await waitFor(() => expect(count()).toHaveTextContent('3 of 3'))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')
  })

  it('scrolls the current match into view', async () => {
    render(
      <div style={{ width: 800, height: 600 }}>
        <OpencellViewer
          file={workbookFile([
            { name: 'Sheet1', rows: rowsOf({ 100: textCell('T100', 'needle') }) },
          ])}
        />
      </div>,
    )

    await waitFor(() => expect(screen.getByTestId('viewport')).toBeInTheDocument())
    await typeQuery('needle')

    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('T100'))
    await waitFor(() => expect(screen.getByTestId('viewport').scrollTop).toBeGreaterThan(0))
    expect(screen.getByTestId('viewport').scrollLeft).toBeGreaterThan(0)
  })

  it('reports a query that matches no cell', async () => {
    render(
      <OpencellViewer
        file={workbookFile([{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'alpha') }) }])}
      />,
    )

    await screen.findByText('alpha', { selector: '[data-testid="cell"] span' })
    await typeQuery('zzz')

    await waitFor(() => expect(count()).toHaveTextContent('No matches'))
    expect(searchMatches()).toHaveLength(0)
    expect(currentMatch()).toHaveLength(0)
  })

  it('brings a match on another sheet with frozen panes into view', async () => {
    const frozenXml =
      '<?xml version="1.0"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0">' +
      '<pane xSplit="3" ySplit="1" topLeftCell="D2" activePane="bottomRight" state="frozen"/>' +
      '</sheetView></sheetViews>' +
      '<cols>' +
      '<col min="1" max="1" width="20" customWidth="1"/>' +
      '<col min="2" max="2" width="30" customWidth="1"/>' +
      '<col min="3" max="3" width="20" customWidth="1"/>' +
      '</cols>' +
      '<sheetData>' +
      `<row r="1">${textCell('A1', 'header')}</row>` +
      `<row r="112">${textCell('B112', 'needle')}</row>` +
      '</sheetData></worksheet>'

    render(
      <StrictMode>
        <div style={{ width: 800, height: 600 }}>
          <OpencellViewer
            file={workbookFile(
              [
                { name: 'First', rows: rowsOf({ 1: textCell('A1', 'needle') }) },
                { name: 'Second' },
              ],
              'frozen.xlsx',
              { parts: { 'xl/worksheets/sheet2.xml': frozenXml } },
            )}
          />
        </div>
      </StrictMode>,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(count()).toHaveTextContent('1 of 2'))

    fireEvent.click(screen.getByLabelText('Next match'))

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'),
    )
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('B112'))
    await waitFor(() => expect(screen.getByTestId('viewport').scrollTop).toBeGreaterThan(0))
    fireEvent.scroll(screen.getByTestId('viewport'))
    await waitFor(() =>
      expect(
        document.querySelector('[data-testid="cell"][data-row="112"][data-column="2"]'),
      ).toHaveAttribute('data-search-current', 'true'),
    )
  })
})

describe('clearing the search', () => {
  it('clears the search highlights when the query is cleared', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'needle') + textCell('B1', 'needle') }) },
        ])}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(searchMatches()).toHaveLength(2))

    await typeQuery('')

    await waitFor(() => expect(searchMatches()).toHaveLength(0))
    expect(currentMatch()).toHaveLength(0)
    expect(count()).toHaveTextContent('')
  })

  it('clears the search when another workbook is opened', async () => {
    const first = workbookFile(
      [{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'needle') }) }],
      'first.xlsx',
    )
    const second = workbookFile(
      [{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'other') }) }],
      'second.xlsx',
    )
    const { rerender } = render(<OpencellViewer file={first} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(searchMatches()).toHaveLength(1))

    rerender(<OpencellViewer file={second} />)

    expect(await screen.findByText('other', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByLabelText('Find')).not.toBeInTheDocument())
    expect(searchMatches()).toHaveLength(0)
    expect(await openSearch()).toHaveValue('')
    expect(count()).toHaveTextContent('')
  })

  it('restores host highlights when the search is cleared', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'Sheet1',
            rows: rowsOf({ 1: textCell('A1', 'needle') + textCell('B1', 'host') }),
          },
        ])}
        highlights={['Sheet1!B1']}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(searchMatches()).toHaveLength(1))
    expect(cell(1, 2)).toHaveAttribute('data-highlighted', 'true')

    await typeQuery('')

    await waitFor(() => expect(searchMatches()).toHaveLength(0))
    expect(cell(1, 2)).toHaveAttribute('data-highlighted', 'true')
    expect(currentMatch()).toHaveLength(0)
  })
})

describe('the search action bar', () => {
  const oneCell = () => [
    { name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'needle') + textCell('B1', 'needle') }) },
  ]

  it('hides the search controls until the search button opens them', async () => {
    render(<OpencellViewer file={workbookFile(oneCell())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    const toggle = screen.getByRole('button', { name: 'Search' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByLabelText('Find')).not.toBeInTheDocument()
    expect(screen.queryByTestId('search-count')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Previous match')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Next match')).not.toBeInTheDocument()
  })

  it('opens the search bar from the button beside the zoom controls', async () => {
    render(<OpencellViewer file={workbookFile(oneCell())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    const toggle = screen.getByRole('button', { name: 'Search' })
    fireEvent.click(toggle)

    const input = await screen.findByLabelText('Find')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByTestId('search-action-bar')).toContainElement(input)
    expect(screen.getByLabelText('Run search')).toBeInTheDocument()
    expect(screen.getByLabelText('Previous match')).toBeInTheDocument()
    expect(screen.getByLabelText('Next match')).toBeInTheDocument()
    expect(screen.getByLabelText('Close search')).toBeInTheDocument()
  })

  it('runs the query from the magnifier button', async () => {
    render(
      <OpencellViewer
        file={workbookFile([
          {
            name: 'First',
            rows: rowsOf({ 1: textCell('A1', 'needle') + textCell('B1', 'needle') }),
          },
          { name: 'Second', rows: rowsOf({ 1: textCell('A1', 'needle') }) },
        ])}
      />,
    )

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(count()).toHaveTextContent('1 of 3'))

    fireEvent.click(screen.getByLabelText('Next match'))
    await waitFor(() => expect(count()).toHaveTextContent('2 of 3'))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('B1')

    fireEvent.click(screen.getByLabelText('Run search'))
    await waitFor(() => expect(count()).toHaveTextContent('1 of 3'))
    expect(screen.getByTestId('cell-name')).toHaveTextContent('A1')
  })

  it('closes the search bar and clears its search', async () => {
    render(<OpencellViewer file={workbookFile(oneCell())} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    const toggle = screen.getByLabelText('Search')
    const expectCleared = async () => {
      await waitFor(() => expect(screen.queryByLabelText('Find')).not.toBeInTheDocument())
      expect(screen.queryByTestId('search-count')).not.toBeInTheDocument()
      expect(searchMatches()).toHaveLength(0)
      expect(currentMatch()).toHaveLength(0)
    }

    await typeQuery('needle')
    await waitFor(() => expect(searchMatches()).toHaveLength(2))
    fireEvent.click(toggle)
    await expectCleared()

    fireEvent.click(toggle)
    await typeQuery('needle')
    await waitFor(() => expect(searchMatches()).toHaveLength(2))
    fireEvent.click(screen.getByLabelText('Close search'))
    await expectCleared()

    fireEvent.click(toggle)
    const input = await screen.findByLabelText('Find')
    fireEvent.change(input, { target: { value: 'needle' } })
    await waitFor(() => expect(searchMatches()).toHaveLength(2))
    fireEvent.keyDown(input, { key: 'Escape' })
    await expectCleared()
  })

  it('closes and clears the search bar when another workbook opens', async () => {
    const first = workbookFile(
      [{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'needle') }) }],
      'first.xlsx',
    )
    const second = workbookFile(
      [{ name: 'Sheet1', rows: rowsOf({ 1: textCell('A1', 'other') }) }],
      'second.xlsx',
    )
    const { rerender } = render(<OpencellViewer file={first} />)

    await waitFor(() => expect(cell(1, 1)).toBeInTheDocument())
    await typeQuery('needle')
    await waitFor(() => expect(searchMatches()).toHaveLength(1))

    rerender(<OpencellViewer file={second} />)

    expect(await screen.findByText('other', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByLabelText('Find')).not.toBeInTheDocument())
    expect(searchMatches()).toHaveLength(0)

    fireEvent.click(screen.getByLabelText('Search'))
    expect(await screen.findByLabelText('Find')).toHaveValue('')
    expect(screen.queryByTestId('search-count')).toHaveTextContent('')
  })
})

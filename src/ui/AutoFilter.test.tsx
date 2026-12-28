import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

const inline = (ref: string, text: string) =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`

function workbookFile(rows: string, extra = '<autoFilter ref="A1:B3"/>') {
  const sheet =
    '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${rows}</sheetData>${extra}</worksheet>`
  const bytes = buildWorkbook([{ name: 'Sheet1' }], {
    parts: { 'xl/worksheets/sheet1.xml': sheet },
  })
  return new File([bytes as BlobPart], 'filter.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

const rows =
  `<row r="1">${inline('A1', 'Name')}${inline('B1', 'Status')}${inline('C1', 'Note')}</row>` +
  `<row r="2">${inline('A2', 'a')}${inline('B2', 'Open')}</row>` +
  `<row r="3">${inline('A3', 'b')}${inline('B3', 'Closed')}</row>` +
  `<row r="4">${inline('A4', 'outside')}</row>`

const tableFiles = (sheetRows: string) => {
  const sheet =
    '<?xml version="1.0"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheetData>${sheetRows}</sheetData>` +
    '<tableParts count="2"><tablePart r:id="rId1"/><tablePart r:id="rId2"/></tableParts>' +
    '</worksheet>'
  const table = (id: number, ref: string) =>
    '<?xml version="1.0"?>' +
    '<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    `id="${id}" name="T${id}" ref="${ref}">` +
    `<autoFilter ref="${ref}"/>` +
    '<tableStyleInfo name="TableStyleMedium3" showRowStripes="1"/>' +
    '</table>'
  const bytes = buildWorkbook([{ name: 'Sheet1' }], {
    parts: {
      'xl/worksheets/sheet1.xml': sheet,
      'xl/worksheets/_rels/sheet1.xml.rels':
        '<?xml version="1.0"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table2.xml"/>' +
        '</Relationships>',
      'xl/tables/table1.xml': table(1, 'A1:B3'),
      'xl/tables/table2.xml': table(2, 'D5:E7'),
    },
  })
  return new File([bytes as BlobPart], 'tables.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

const tableRows =
  `<row r="1">${inline('A1', 'Name')}${inline('B1', 'Status')}</row>` +
  `<row r="2">${inline('A2', 'a')}${inline('B2', 'Open')}</row>` +
  `<row r="3">${inline('A3', 'b')}${inline('B3', 'Closed')}</row>` +
  `<row r="4">${inline('A4', 'outside')}</row>` +
  `<row r="5">${inline('D5', 'Name2')}${inline('E5', 'State')}</row>` +
  `<row r="6">${inline('D6', 'x')}${inline('E6', 'Active')}</row>` +
  `<row r="7">${inline('D7', 'y')}${inline('E7', 'Inactive')}</row>` +
  `<row r="8">${inline('D8', 'outside2')}</row>`

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement | null

describe('auto-filter controls', () => {
  it('marks the headers an auto-filter covers', async () => {
    render(<OpencellViewer file={workbookFile(rows)} />)
    await screen.findByText('Name', { selector: '[data-testid="cell"] span' })

    expect(screen.getByLabelText('Filter column A')).toBeInTheDocument()
    expect(screen.getByLabelText('Filter column B')).toBeInTheDocument()
    expect(screen.queryByLabelText('Filter column C')).not.toBeInTheDocument()
  })

  it('hides rows that do not match the chosen value', async () => {
    render(<OpencellViewer file={workbookFile(rows)} />)
    await screen.findByText('Open', { selector: '[data-testid="cell"] span' })

    fireEvent.click(screen.getByLabelText('Filter column B'))
    const select = await screen.findByLabelText('Filter values')
    expect([...select.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'All',
      'Closed',
      'Open',
    ])
    fireEvent.change(select, { target: { value: 'Open' } })

    await waitFor(() => expect(cell(3, 1)).toBeNull())
    expect(cell(2, 1)).toBeInTheDocument()
    expect(cell(4, 1)).toBeInTheDocument()
  })

  it('restores every row when the filter is cleared', async () => {
    render(<OpencellViewer file={workbookFile(rows)} />)
    await screen.findByText('Open', { selector: '[data-testid="cell"] span' })

    fireEvent.click(screen.getByLabelText('Filter column B'))
    fireEvent.change(await screen.findByLabelText('Filter values'), { target: { value: 'Open' } })
    await waitFor(() => expect(cell(3, 1)).toBeNull())

    fireEvent.change(screen.getByLabelText('Filter values'), { target: { value: '' } })
    await waitFor(() => expect(cell(3, 1)).toBeInTheDocument())
  })

  it('leaves a sheet without an auto-filter unchanged', async () => {
    render(<OpencellViewer file={workbookFile(rows, '')} />)
    await screen.findByText('Name', { selector: '[data-testid="cell"] span' })

    expect(screen.queryByTestId('filter-button')).not.toBeInTheDocument()
    expect(cell(3, 1)).toBeInTheDocument()
    expect(cell(4, 1)).toBeInTheDocument()
  })

  it('marks the headers of a table auto-filter and filters its rows', async () => {
    render(<OpencellViewer file={tableFiles(tableRows)} />)
    await screen.findByText('Name2', { selector: '[data-testid="cell"] span' })

    expect(screen.getByLabelText('Filter column A')).toBeInTheDocument()
    expect(screen.getByLabelText('Filter column B')).toBeInTheDocument()
    expect(screen.getByLabelText('Filter column D')).toBeInTheDocument()
    expect(screen.getByLabelText('Filter column E')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Filter column B'))
    fireEvent.change(await screen.findByLabelText('Filter values'), {
      target: { value: 'Closed' },
    })
    await waitFor(() => expect(cell(2, 1)).toBeNull())
    expect(cell(3, 1)).toBeInTheDocument()
    expect(cell(4, 1)).toBeInTheDocument()
  })

  it('keeps a separate filter for each table on a sheet', async () => {
    render(<OpencellViewer file={tableFiles(tableRows)} />)
    await screen.findByText('Name2', { selector: '[data-testid="cell"] span' })

    fireEvent.click(screen.getByLabelText('Filter column B'))
    fireEvent.change(await screen.findByLabelText('Filter values'), {
      target: { value: 'Closed' },
    })
    await waitFor(() => expect(cell(2, 1)).toBeNull())
    // Filtering the first table leaves the second table's rows alone.
    expect(cell(6, 4)).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Filter column E'))
    fireEvent.change(await screen.findByLabelText('Filter values'), {
      target: { value: 'Active' },
    })
    await waitFor(() => expect(cell(7, 4)).toBeNull())
    expect(cell(8, 4)).toBeInTheDocument()
  })
})

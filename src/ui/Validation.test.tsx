import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

const inline = (ref: string, text: string) =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`

function workbookFile(rows: string, validations: string) {
  const sheet =
    '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${rows}</sheetData><dataValidations>${validations}</dataValidations></worksheet>`
  const bytes = buildWorkbook([{ name: 'Summary' }], {
    parts: { 'xl/worksheets/sheet1.xml': sheet },
  })
  return new File([bytes as BlobPart], 'validation.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

const cell = (row: number, column: number) =>
  document.querySelector(
    `[data-testid="cell"][data-row="${row}"][data-column="${column}"]`,
  ) as HTMLElement

describe('list validation in the viewer', () => {
  const list =
    '<dataValidation type="list" allowBlank="1" sqref="B2:B3"><formula1>"Pending,Reviewed,Validated,Approved"</formula1></dataValidation>'
  const rows =
    `<row r="2">${inline('B2', 'Pending')}${inline('C2', 'outside')}</row>` +
    `<row r="3">${inline('B3', 'Reviewed')}</row>`

  it('chooses one of the allowed values', async () => {
    render(<OpencellViewer file={workbookFile(rows, list)} />)
    await screen.findByText('Pending', { selector: '[data-testid="cell"] span' })

    fireEvent.mouseDown(cell(2, 2))
    const select = await screen.findByLabelText('Choose a value')
    expect([...select.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'Blank',
      'Pending',
      'Reviewed',
      'Validated',
      'Approved',
    ])

    fireEvent.change(select, { target: { value: 'Validated' } })
    await waitFor(() => expect(cell(2, 2).textContent).toBe('Validated'))
  })

  it('keeps a list matched to its range', async () => {
    render(<OpencellViewer file={workbookFile(rows, list)} />)
    await screen.findByText('Pending', { selector: '[data-testid="cell"] span' })

    fireEvent.mouseDown(cell(3, 2))
    expect(await screen.findByLabelText('Choose a value')).toBeInTheDocument()

    fireEvent.mouseDown(cell(2, 3))
    await waitFor(() => expect(screen.queryByLabelText('Choose a value')).not.toBeInTheDocument())
  })

  it('offers a blank only when the file allows it', async () => {
    const validations =
      '<dataValidation type="list" allowBlank="1" sqref="B2"><formula1>"Yes,No"</formula1></dataValidation>' +
      '<dataValidation type="list" allowBlank="0" sqref="B3"><formula1>"Yes,No"</formula1></dataValidation>'
    render(
      <OpencellViewer
        file={workbookFile(
          `<row r="2">${inline('B2', 'Yes')}</row><row r="3">${inline('B3', 'No')}</row>`,
          validations,
        )}
      />,
    )
    await screen.findByText('Yes', { selector: '[data-testid="cell"] span' })

    fireEvent.mouseDown(cell(2, 2))
    let select = await screen.findByLabelText('Choose a value')
    expect(select.querySelector('option[value=""]')).not.toBeNull()

    fireEvent.mouseDown(cell(3, 2))
    select = await screen.findByLabelText('Choose a value')
    expect(select.querySelector('option[value=""]')).toBeNull()
  })
})

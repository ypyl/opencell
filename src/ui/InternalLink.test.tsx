import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook, type SheetSpec } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

const inline = (ref: string, text: string) =>
  `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`

const worksheet = (rows: string, links: string) =>
  '<?xml version="1.0"?>' +
  '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  `<sheetData>${rows}</sheetData><hyperlinks>${links}</hyperlinks></worksheet>`

function workbookFile(
  sheets: SheetSpec[],
  firstSheet?: { rows: string; links: string },
  name = 'links.xlsx',
) {
  return new File(
    [
      buildWorkbook(sheets, {
        parts: firstSheet
          ? { 'xl/worksheets/sheet1.xml': worksheet(firstSheet.rows, firstSheet.links) }
          : {},
      }) as BlobPart,
    ],
    name,
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  )
}

describe('internal links in the viewer', () => {
  it('follows a link to another sheet', async () => {
    render(
      <div style={{ width: 800, height: 400 }}>
        <OpencellViewer
          file={workbookFile(
            [
              { name: 'First' },
              { name: 'Second', rows: `<row r="1">${inline('A1', 'second')}</row>` },
            ],
            {
              rows: `<row r="1">${inline('A1', 'Go')}</row>`,
              links: '<hyperlink ref="A1" location="Second!T100"/>',
            },
          )}
        />
      </div>,
    )

    fireEvent.click(await screen.findByTestId('link'))

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('aria-selected', 'true'),
    )
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('T100'))
    expect(screen.getByTestId('viewport').scrollTop).toBeGreaterThan(0)
    expect(screen.getByTestId('viewport').scrollLeft).toBeGreaterThan(0)
  })

  it('follows a link on the same sheet', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [{ name: 'First' }],
          {
            rows: `<row r="1">${inline('A1', 'Go')}</row><row r="3">${inline('C3', 'home')}</row>`,
            links: '<hyperlink ref="A1" location="First!C3"/>',
          },
        )}
      />,
    )

    fireEvent.click(await screen.findByTestId('link'))

    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('C3'))
    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true')
  })

  it('accepts a quoted sheet name in an internal link', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [
            { name: 'First' },
            { name: 'My Sheet', rows: `<row r="2">${inline('B2', 'named')}</row>` },
          ],
          {
            rows: `<row r="1">${inline('A1', 'Go')}</row>`,
            links: '<hyperlink ref="A1" location="\'My Sheet\'!B2"/>',
          },
        )}
      />,
    )

    fireEvent.click(await screen.findByTestId('link'))

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'My Sheet' })).toHaveAttribute('aria-selected', 'true'),
    )
    await waitFor(() => expect(screen.getByTestId('cell-name')).toHaveTextContent('B2'))
  })

  it('leaves a link to an unknown or hidden sheet as plain text', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [
            { name: 'First' },
            { name: 'Secret', hidden: true, rows: `<row r="1">${inline('A1', 'hidden')}</row>` },
          ],
          {
            rows: `<row r="1">${inline('A1', 'Go')}</row>`,
            links: '<hyperlink ref="A1" location="Secret!A1"/>',
          },
        )}
      />,
    )

    expect(await screen.findByText('Go', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(screen.queryByTestId('link')).not.toBeInTheDocument()
  })

  it('leaves a link to a cell outside the sheet as plain text', async () => {
    render(
      <OpencellViewer
        file={workbookFile(
          [{ name: 'First' }, { name: 'Second', rows: `<row r="1">${inline('A1', 'second')}</row>` }],
          {
            rows: `<row r="1">${inline('A1', 'Go')}</row>`,
            links: '<hyperlink ref="A1" location="Second!A500"/>',
          },
        )}
      />,
    )

    expect(await screen.findByText('Go', { selector: '[data-testid="cell"] span' })).toBeInTheDocument()
    expect(screen.queryByTestId('link')).not.toBeInTheDocument()
  })
})

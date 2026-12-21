import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { OpencellViewer } from './OpencellViewer'

function workbookFile(externalLinks: boolean) {
  const bytes = buildWorkbook(
    [
      { name: 'First', rows: '<row r="1"><c r="A1"><v>1</v></c></row>' },
      { name: 'Second', rows: '<row r="1"><c r="A1"><v>2</v></c></row>' },
    ],
    { externalLinks },
  )
  return new File([bytes as BlobPart], 'book.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

describe('external-link notice', () => {
  it('tells the user when a workbook carries external links', async () => {
    render(<OpencellViewer file={workbookFile(true)} />)

    const notice = await screen.findByTestId('external-links-notice')
    expect(notice).toHaveTextContent(/external links/i)
    expect(notice).toHaveTextContent(/not updated/i)
  })

  it('keeps the notice on every sheet', async () => {
    render(<OpencellViewer file={workbookFile(true)} />)

    expect(await screen.findByTestId('external-links-notice')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Second' }))
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    )
    expect(screen.getByTestId('external-links-notice')).toBeInTheDocument()
  })

  it('shows no external-link notice without external references', async () => {
    render(<OpencellViewer file={workbookFile(false)} />)
    await screen.findByText('1', { selector: '[data-testid="cell"] span' })

    expect(screen.queryByTestId('external-links-notice')).not.toBeInTheDocument()
  })
})

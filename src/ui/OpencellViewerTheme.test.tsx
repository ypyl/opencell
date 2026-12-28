import type { ComponentProps } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'

vi.mock('@mantine/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@mantine/core')>()
  const Provider = (props: ComponentProps<typeof actual.MantineProvider>) => (
    <actual.MantineProvider {...props} />
  )
  return {
    ...actual,
    MantineProvider: vi.fn(Provider),
  }
})

import { MantineProvider } from '@mantine/core'
import { OpencellViewer } from './OpencellViewer'

const file = new File(
  [
    buildWorkbook([
      { name: 'Sheet1', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>host theme</t></is></c></row>' },
    ]) as BlobPart,
  ],
  'theme.xlsx',
)

describe('the embedded viewer theme', () => {
  it('uses the host theme instead of adding a fallback provider', async () => {
    const provider = MantineProvider as unknown as ReturnType<typeof vi.fn>
    provider.mockClear()

    render(
      <MantineProvider>
        <OpencellViewer file={file} />
      </MantineProvider>,
    )

    expect(
      await screen.findByText('host theme', { selector: '[data-testid="cell"] span' }),
    ).toBeInTheDocument()
    expect(provider).toHaveBeenCalledTimes(1)
    expect(provider.mock.calls[0]?.[0]).not.toHaveProperty('defaultColorScheme')
  })
})

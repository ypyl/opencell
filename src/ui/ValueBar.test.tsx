import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ValueBar } from './ValueBar'

const value = 'first line\nsecond line\nthird line'

describe('the value bar', () => {
  it('keeps a multi-line value one line tall by default', () => {
    render(<ValueBar value={value} />)
    const bar = screen.getByTestId('cell-value')

    expect(bar.style.height).toBe('26px')
    expect(bar.textContent).toBe('first line')
  })

  it('scrolls a multi-line value with the arrow keys', () => {
    render(<ValueBar value={value} />)
    const bar = screen.getByTestId('cell-value')

    fireEvent.keyDown(bar, { key: 'ArrowDown' })
    expect(bar.textContent).toBe('second line')

    fireEvent.keyDown(bar, { key: 'ArrowDown' })
    expect(bar.textContent).toBe('third line')

    fireEvent.keyDown(bar, { key: 'ArrowUp' })
    expect(bar.textContent).toBe('second line')
  })

  it('expands the value bar to show several lines', () => {
    render(<ValueBar value={value} />)
    const bar = screen.getByTestId('cell-value')
    const toggle = screen.getByTestId('value-bar-toggle')

    fireEvent.click(toggle)
    expect(parseInt(bar.style.height, 10)).toBeGreaterThan(26)
    expect(bar.textContent).toContain('first line')
    expect(bar.textContent).toContain('third line')

    fireEvent.click(toggle)
    expect(bar.style.height).toBe('26px')
    expect(bar.textContent).toBe('first line')
  })
})

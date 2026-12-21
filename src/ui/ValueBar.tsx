import { useState, type CSSProperties, type KeyboardEvent } from 'react'

const LINE_HEIGHT = 18
const COLLAPSED_HEIGHT = LINE_HEIGHT + 8
const EXPANDED_HEIGHT = 148

/**
 * The value beside the name box. One line tall by default; a multi-line value is walked
 * with the arrow keys one line at a time, and the chevron expands it to a wrapped,
 * scrollable box, the way a formula bar behaves.
 */
export function ValueBar({ value }: { value: string }) {
  const [expanded, setExpanded] = useState(false)
  const [line, setLine] = useState(0)

  const lines = value.split('\n')
  const shown = Math.min(line, Math.max(0, lines.length - 1))

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (expanded) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setLine((current) => {
        const next = event.key === 'ArrowDown' ? current + 1 : current - 1
        return Math.min(Math.max(0, next), lines.length - 1)
      })
    }
  }

  const box: CSSProperties = {
    flex: 1,
    display: 'flex',
    alignItems: 'flex-start',
    minWidth: 0,
    border: '1px solid var(--mantine-color-default-border)',
    borderRadius: 4,
    background: 'var(--mantine-color-body)',
  }

  return (
    <div data-testid="value-bar" style={box}>
      <div
        data-testid="cell-value"
        aria-label="cell value"
        tabIndex={0}
        onKeyDown={onKeyDown}
        style={{
          flex: 1,
          minWidth: 0,
          height: expanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT,
          boxSizing: 'border-box',
          padding: '4px 8px',
          fontSize: 13,
          lineHeight: `${LINE_HEIGHT}px`,
          overflowY: expanded ? 'auto' : 'hidden',
          overflowX: 'hidden',
          whiteSpace: expanded ? 'pre-wrap' : 'nowrap',
          wordBreak: expanded ? 'break-word' : undefined,
          outline: 'none',
          cursor: 'text',
        }}
      >
        {expanded ? value : (lines[shown] ?? '')}
      </div>
      <button
        type="button"
        data-testid="value-bar-toggle"
        aria-label={expanded ? 'Collapse cell value' : 'Expand cell value'}
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
        style={{
          alignSelf: 'stretch',
          width: 26,
          flex: 'none',
          border: 'none',
          borderLeft: '1px solid var(--mantine-color-default-border)',
          background: 'transparent',
          color: 'var(--mantine-color-dimmed)',
          cursor: 'pointer',
          fontSize: 11,
          lineHeight: 1,
        }}
      >
        {expanded ? '▴' : '▾'}
      </button>
    </div>
  )
}

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Testing Library registers this itself only when a global afterEach exists,
// and this project runs vitest without globals.
afterEach(() => {
  cleanup()
})

// jsdom has no canvas and logs a "not implemented" line every time one is asked
// for a context. The reader falls back to a fixed character width, which is what
// a wrapped-row test wants anyway.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() =>
    null) as unknown as typeof HTMLCanvasElement.prototype.getContext
}

// jsdom has no ResizeObserver, and Mantine's Scroller observes its container with one.
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver
}

// jsdom does no layout, so Recharts' responsive container would measure zero.
// A chart is given a pixel frame and its container asks for 100% of it, so resolve
// inline pixel and percentage sizes up the tree and expose the result as the
// content size Recharts reads.
function layoutSize(element: HTMLElement, axis: 'width' | 'height'): number {
  let node: HTMLElement | null = element
  let percent = 100
  while (node) {
    const value = node.style?.[axis] ?? ''
    if (value.endsWith('px')) return Math.round((parseFloat(value) * percent) / 100)
    if (value.endsWith('%')) percent = (percent * parseFloat(value)) / 100
    node = node.parentElement
  }
  return 0
}

if (typeof HTMLElement !== 'undefined') {
  for (const axis of ['width', 'height'] as const) {
    Object.defineProperty(HTMLElement.prototype, axis === 'width' ? 'clientWidth' : 'clientHeight', {
      configurable: true,
      get(this: HTMLElement) {
        return layoutSize(this, axis)
      },
    })
  }
}
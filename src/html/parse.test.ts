import { describe, expect, it } from 'vitest'
import { forceYieldClock } from '../test/clock'
import { parseHtml } from './parse'

describe('the HTML export scanner', () => {
  it('parses comments, entities, raw styles, void elements and implicit closes', async () => {
    const html =
      '<!DOCTYPE html><!-- <table>ignored</table> --><html><head>' +
      '<style>td > b { color: red; }</style></head><body><table>' +
      '<tr><td>a &amp; b&nbsp;c<br>next<td>two</tr>' +
      '<tr><td colspan="2"><table><tr><td>inner</td></tr></table></td></tr>' +
      '</table></body></html>'

    const root = await parseHtml(html)
    const tables = root.querySelectorAll('table')
    const style = root.querySelector('style')

    expect(tables).toHaveLength(2)
    expect(style?.textContent).toBe('td > b { color: red; }')
    const outer = tables[0]!
    const nested = tables[1]!
    expect(outer.parentElement?.closest('table')).toBeNull()
    expect(nested.parentElement?.closest('table')).toBe(outer)
    expect(outer.children.filter((child) => child.tagName === 'tr')).toHaveLength(2)
    const cells = outer.querySelector('tr')!.children
    expect(cells).toHaveLength(2)
    expect(cells[0]!.textContent).toBe('a & b\u00a0cnext')
    expect(cells[0]!.getAttribute('colspan')).toBeNull()
    expect(cells[1]!.textContent).toBe('two')
  })

  it('parses quoted and unquoted attributes and lowercases names', async () => {
    const root = await parseHtml(
      '<div DATA-X="a &quot;b&quot;" class=one title=\'two\' hidden></div>',
    )
    const div = root.querySelector('div')!

    expect(div.getAttribute('data-x')).toBe('a "b"')
    expect(div.getAttribute('CLASS')).toBe('one')
    expect(div.getAttribute('title')).toBe('two')
    expect(div.attributes.has('hidden')).toBe(true)
  })

  it('yields while scanning a large export', async () => {
    const html = `<table>${'<tr><td>value</td><td>second</td></tr>'.repeat(4000)}</table>`
    let ticks = 0
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      const root = await parseHtml(html)
      expect(root.querySelectorAll('tr')).toHaveLength(4000)
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(ticks).toBeGreaterThan(0)
  })

  it('stops scanning when the signal aborts', async () => {
    const controller = new AbortController()
    const html = `<table>${'<tr><td>value</td></tr>'.repeat(4000)}</table>`
    const restore = forceYieldClock()
    const timer = setTimeout(() => controller.abort(), 0)
    try {
      await expect(parseHtml(html, controller.signal)).rejects.toMatchObject({
        name: 'AbortError',
      })
    } finally {
      clearTimeout(timer)
      restore()
    }
  })
})

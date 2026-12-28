import { describe, expect, it } from 'vitest'
import { forceYieldClock } from '../test/clock'
import { DEFAULT_THEME } from './theme'
import { readSharedStrings, richTextFromXmlAsync } from './shared-strings'

const sst = (inner: string) =>
  `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${inner}</sst>`

describe('the shared-string scanner', () => {
  it('reads plain and rich strings with their runs', async () => {
    const items = await readSharedStrings(
      sst(
        '<si><t>plain &amp; simple</t></si>' +
          '<si><r><rPr><b/><color rgb="FFFF0000"/><sz val="14"/></rPr><t>Bold red </t></r>' +
          '<r><rPr><i/></rPr><t>italic</t></r></si>',
      ),
      DEFAULT_THEME,
    )

    expect(items).toHaveLength(2)
    expect(items[0]).toEqual({ text: 'plain & simple', runs: null })
    expect(items[1]?.text).toBe('Bold red italic')
    expect(items[1]?.runs?.[0]).toMatchObject({
      text: 'Bold red ',
      bold: true,
      color: 'rgb(255, 0, 0)',
      size: 14,
    })
    expect(items[1]?.runs?.[1]).toMatchObject({ text: 'italic', italic: true })
  })

  it('reads prefixed shared strings and drops phonetic runs', async () => {
    const items = await readSharedStrings(
      '<?xml version="1.0"?><x:sst xmlns:x="urn:test"><x:si><x:t>one</x:t>' +
        '<x:rPh sb="0" eb="1"><x:t>ignored</x:t></x:rPh></x:si></x:sst>',
      DEFAULT_THEME,
    )

    expect(items).toEqual([{ text: 'one', runs: null }])
  })

  it('yields while scanning a large shared string table', async () => {
    const xml = sst(
      Array.from({ length: 2000 }, (_, index) => `<si><t>value-${index}</t></si>`).join(''),
    )
    let ticks = 0
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      const items = await readSharedStrings(xml, DEFAULT_THEME)
      expect(items).toHaveLength(2000)
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(ticks).toBeGreaterThan(0)
  })

  it('stops scanning when the signal aborts', async () => {
    const controller = new AbortController()
    const xml = sst(Array.from({ length: 2000 }, (_, index) => `<si><t>value-${index}</t></si>`).join(''))
    const restore = forceYieldClock()
    const timer = setTimeout(() => controller.abort(), 0)
    try {
      await expect(readSharedStrings(xml, DEFAULT_THEME, controller.signal)).rejects.toMatchObject({
        name: 'AbortError',
      })
    } finally {
      clearTimeout(timer)
      restore()
    }
  })

  it('yields while decoding a huge inline rich string', async () => {
    const huge = 'hello &amp; '.repeat(20_000)
    const xml = `<r><rPr><b/></rPr><t>${huge}</t></r><r><rPr><i/></rPr><t>end</t></r>`
    let ticks = 0
    const restore = forceYieldClock()
    const timer = setTimeout(() => {
      ticks += 1
    }, 0)
    try {
      const shared = await richTextFromXmlAsync(xml, DEFAULT_THEME)
      expect(shared.text).toBe(`${'hello & '.repeat(20_000)}end`)
      expect(shared.runs).toHaveLength(2)
      expect(shared.runs?.[0]).toMatchObject({ bold: true })
      expect(shared.runs?.[1]).toMatchObject({ italic: true })
    } finally {
      clearTimeout(timer)
      restore()
    }
    expect(ticks).toBeGreaterThan(0)
  })

  it('refuses a shared-string part that declares a document type', async () => {
    await expect(
      readSharedStrings(
        '<!DOCTYPE sst [<!ENTITY x "y">]><sst><si><t>&x;</t></si></sst>',
        DEFAULT_THEME,
      ),
    ).rejects.toThrow(/document type/)
  })

  it('refuses malformed shared-string XML', async () => {
    await expect(
      readSharedStrings(sst('<si><t>unclosed</si>'), DEFAULT_THEME),
    ).rejects.toThrow(/not valid XML/)
    await expect(
      readSharedStrings(sst('<si><t>unclosed</t></si>'), DEFAULT_THEME),
    ).resolves.toEqual([{ text: 'unclosed', runs: null }])
    await expect(
      readSharedStrings(sst('<si><t>one</t></si></sst>'), DEFAULT_THEME),
    ).rejects.toThrow(/not valid XML/)
  })
})

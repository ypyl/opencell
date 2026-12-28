import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { cellKey } from '../model/types'
import { readXlsx } from './read'

const commentsRel =
  '<?xml version="1.0"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="../comments1.xml"/>' +
  '</Relationships>'

const commentsXml = (body: string) =>
  '<?xml version="1.0"?>' +
  '<comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><authors><author>Ada</author></authors>' +
  `<commentList>${body}</commentList></comments>`

function workbookWith(comments?: string, rels: string | null = commentsRel) {
  const parts: Record<string, string> = {}
  if (comments !== undefined) parts['xl/comments1.xml'] = comments
  if (rels !== null) parts['xl/worksheets/_rels/sheet1.xml.rels'] = rels
  return buildWorkbook(
    [{ name: 'S', rows: '<row r="1"><c r="A1" t="inlineStr"><is><t>value</t></is></c></row>' }],
    { parts },
  )
}

describe('reading cell comments', () => {
  it('reads a comment with its author and text', async () => {
    const workbook = await readXlsx(
      workbookWith(
        commentsXml('<comment ref="A1" authorId="0"><text><r><t>First line</t></r><r><t xml:space="preserve"> second</t></r></text></comment>'),
      ),
    )

    expect(workbook.sheets[0].comments?.get(cellKey(1, 1))).toEqual({
      text: 'First line second',
      author: 'Ada',
    })
    expect(workbook.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('value')
  })

  it('opens a sheet whose comments part cannot be read', async () => {
    const missing = await readXlsx(workbookWith(undefined, null))
    expect(missing.sheets[0].comments).toBeUndefined()

    const malformed = await readXlsx(workbookWith('<comments><broken>'))
    expect(malformed.sheets[0].comments).toBeUndefined()
    expect(malformed.sheets[0].cells.get(cellKey(1, 1))?.display).toBe('value')
  })

  it('refuses a comments part that declares an external entity', async () => {
    await expect(
      readXlsx(
        workbookWith(
          '<?xml version="1.0"?><!DOCTYPE comments [<!ENTITY e SYSTEM "file:///etc/passwd">]><comments/>',
        ),
      ),
    ).rejects.toThrow(/external entity/)
  })

  it('ignores a comment with an empty text and a target outside the package', async () => {
    const empty = await readXlsx(workbookWith(commentsXml('<comment ref="A1" authorId="0"><text/></comment>')))
    expect(empty.sheets[0].comments).toBeUndefined()

    const outside = await readXlsx(
      workbookWith(commentsXml(''), commentsRel.replace('../comments1.xml', '../../../outside.xml')),
    )
    expect(outside.sheets[0].comments).toBeUndefined()
  })
})

import { describe, expect, it } from 'vitest'
import { buildWorkbook } from '../test/workbook-builder'
import { readXlsx } from './read'

const sheetWith = (validations: string) =>
  '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<sheetData><row r="2"><c r="B2" t="inlineStr"><is><t>Pending</t></is></c></row></sheetData>' +
  `<dataValidations>${validations}</dataValidations></worksheet>`

async function read(validations: string) {
  return readXlsx(
    buildWorkbook([{ name: 'S' }], {
      parts: { 'xl/worksheets/sheet1.xml': sheetWith(validations) },
    }),
  )
}

describe('reading list validations', () => {
  it('reads an inline list, its range and whether a blank is allowed', async () => {
    const workbook = await read(
      '<dataValidation type="list" allowBlank="1" sqref="B2:B26"><formula1>"Pending,Reviewed,Validated,Approved"</formula1></dataValidation>',
    )

    expect(workbook.sheets[0].validations).toEqual([
      {
        ranges: [{ r1: 2, c1: 2, r2: 26, c2: 2 }],
        values: ['Pending', 'Reviewed', 'Validated', 'Approved'],
        allowBlank: true,
      },
    ])
  })

  it('ignores rules that are not inline lists and malformed entries', async () => {
    const workbook = await read(
      '<dataValidation type="list" sqref="B2:B3"><formula1>$A$1:$A$3</formula1></dataValidation>' +
        '<dataValidation type="whole" sqref="B4"><formula1>1</formula1></dataValidation>' +
        '<dataValidation type="list" sqref="bad range"><formula1>"One"</formula1></dataValidation>',
    )
    expect(workbook.sheets[0].validations).toBeUndefined()
    expect(workbook.sheets[0].cells.get('2:2')?.display).toBe('Pending')
  })
})

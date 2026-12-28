import { buildZip } from './zip-builder'

export type SheetSpec = {
  name: string
  hidden?: boolean
  /** The contents of `sheetData`. Cells are written by the caller. */
  rows?: string
  /** The contents of `<cols>`, for a sheet that sizes its columns. */
  cols?: string
  /** The contents of `<sheetFormatPr>`, as attributes only. */
  format?: string
  /** Raw `<sheetViews>` contents inserted before the sheet data. */
  view?: string
  /** Raw XML inserted after the sheet data. */
  tail?: string
}

export type WorkbookOptions = {
  shared?: string[]
  /** Extra parts, keyed by their path inside the archive. */
  parts?: Record<string, string | Uint8Array>
  date1904?: boolean
  externalLinks?: boolean
  activeTab?: number
  definedNames?: { name: string; target: string; localSheetId?: number }[]
}

/**
 * A minimal but valid `.xlsx` in memory: workbook part, rels, one part per
 * sheet, and whatever else the caller passes in `parts`.
 */
export function buildWorkbook(sheets: SheetSpec[], options: WorkbookOptions = {}): Uint8Array {
  const {
    shared = [],
    parts = {},
    date1904 = false,
    externalLinks = false,
    activeTab,
    definedNames = [],
  } = options

  const workbook = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"',
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    date1904 ? '<workbookPr date1904="1"/>' : '',
    activeTab !== undefined ? `<bookViews><workbookView activeTab="${activeTab}"/></bookViews>` : '',
    '<sheets>',
    ...sheets.map(
      (sheet, index) =>
        `<sheet name="${escapeAttribute(sheet.name)}" sheetId="${index + 1}"${
          sheet.hidden ? ' state="hidden"' : ''
        } r:id="rId${index + 1}"/>`,
    ),
    '</sheets>',
    externalLinks
      ? '<externalReferences><externalReference r:id="rIdExt"/></externalReferences>'
      : '',
    definedNames.length > 0
      ? '<definedNames>' +
        definedNames
          .map(
            (entry) =>
              `<definedName name="${escapeAttribute(entry.name)}"${
                entry.localSheetId === undefined ? '' : ` localSheetId="${entry.localSheetId}"`
              }>${escapeText(entry.target)}</definedName>`,
          )
          .join('') +
        '</definedNames>'
      : '',
    '</workbook>',
  ].join('')

  const rels = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    ...sheets.map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${
          index + 1
        }.xml"/>`,
    ),
    externalLinks
      ? '<Relationship Id="rIdExt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLink" Target="externalLinks/externalLink1.xml"/>'
      : '',
    '</Relationships>',
  ].join('')

  const entries: { name: string; data: string | Uint8Array }[] = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0"?><Types/>' },
    { name: 'xl/workbook.xml', data: workbook },
    { name: 'xl/_rels/workbook.xml.rels', data: rels },
    ...sheets.map((sheet, index) => ({
      name: `xl/worksheets/sheet${index + 1}.xml`,
      data: [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
        sheet.format ? `<sheetFormatPr ${sheet.format}/>` : '',
        sheet.view ? `<sheetViews>${sheet.view}</sheetViews>` : '',
        sheet.cols ? `<cols>${sheet.cols}</cols>` : '',
        `<sheetData>${sheet.rows ?? ''}</sheetData>`,
        sheet.tail ?? '',
        '</worksheet>',
      ].join(''),
    })),
  ]

  if (shared.length > 0) {
    entries.push({
      name: 'xl/sharedStrings.xml',
      data: [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        `<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${shared.length}">`,
        ...shared.map((text) => `<si><t>${escapeText(text)}</t></si>`),
        '</sst>',
      ].join(''),
    })
  }

  for (const [name, data] of Object.entries(parts)) entries.push({ name, data })

  return buildZip(entries)
}

export function escapeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeAttribute(text: string): string {
  return escapeText(text).replace(/"/g, '&quot;')
}

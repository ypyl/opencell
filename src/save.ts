import { readZip } from './zip/zip'
import { writeZip, type OutEntry } from './zip/write'
import { rewriteSheet } from './xlsx/write'

export type SaveResult = {
  bytes: Uint8Array
  /** Cells the writer could not find in the sheet part, named as A1 addresses. */
  skipped: string[]
}

/**
 * Save an edited workbook as a new file: rewrite the one sheet part that changed, and
 * copy every other entry exactly as it came in. The original array is not modified.
 */
export async function saveWorkbook(
  original: Uint8Array,
  sheetPart: string,
  edits: Map<string, string>,
): Promise<SaveResult> {
  const zip = readZip(original)
  const sheet = new TextDecoder().decode(await zip.read(sheetPart))
  const rewritten = rewriteSheet(sheet, edits)
  const encoded = new TextEncoder().encode(rewritten.xml)

  const entries: OutEntry[] = []
  for (const name of zip.entries.keys()) {
    entries.push({
      name,
      data: name === sheetPart ? encoded : await zip.read(name),
    })
  }

  return { bytes: await writeZip(entries), skipped: rewritten.skipped }
}

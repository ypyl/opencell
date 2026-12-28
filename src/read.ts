import { isCompoundFile } from './cfb/read'
import { throwIfAborted } from './cooperative'
import { isHtmlTable, readHtmlWorkbook } from './html/read'
import { LIMITS, WorkbookError, overLimit } from './limits'
import type { Workbook } from './model/types'
import { readXls } from './xls/read'
import { readXlsx, type ReadOptions } from './xlsx/read'

export type { ReadOptions }

const ZIP_LOCAL_HEADER = [0x50, 0x4b, 0x03, 0x04]

/**
 * The one entry point. The format is decided by the bytes, never by the file's
 * name: a `.xls` that is an HTML table export is read as HTML, and anything else
 * that is not a workbook is refused.
 */
export async function readWorkbook(
  bytes: Uint8Array,
  options: ReadOptions = {},
): Promise<Workbook> {
  if (bytes.length > LIMITS.fileBytes) overLimit('file size', LIMITS.fileBytes)
  throwIfAborted(options.signal)
  if (isZip(bytes)) return readXlsx(bytes, options)
  if (isCompoundFile(bytes)) return readXls(bytes, options.signal)
  if (isHtmlTable(bytes)) return readHtmlWorkbook(bytes, options.signal)

  throw refuse(bytes)
}

function isZip(bytes: Uint8Array): boolean {
  return ZIP_LOCAL_HEADER.every((byte, index) => bytes[index] === byte)
}

function refuse(bytes: Uint8Array): Error {
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, 256))
    .trimStart()

  if (head.startsWith('<')) {
    return new WorkbookError(
      /^<!doctype\s+html|<html\b/i.test(head)
        ? 'This file is HTML without a table, not a workbook.'
        : 'This file is not a workbook in a format this product reads.',
    )
  }

  return new WorkbookError('This file is not a workbook in a format this product reads.')
}

import { WorkbookError } from '../limits'

/** Refuse a document type before parsing: it can declare external or expanded entities. */
export function refuseDoctype(text: string): void {
  if (text.includes('<!DOCTYPE')) {
    throw new WorkbookError(
      'This workbook is refused: one of its parts declares a document type, which can expand an external entity.',
    )
  }
}

/** Parse one XML part after the shared document-type guard. */
export function parseXmlDocument(text: string, invalid: () => void): Document {
  refuseDoctype(text)
  const document = new DOMParser().parseFromString(text, 'application/xml')
  if ([...document.getElementsByTagName('*')].some((node) => node.localName === 'parsererror')) {
    invalid()
  }
  return document
}

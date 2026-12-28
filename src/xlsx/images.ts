import { LIMITS, overLimit } from '../limits'
import type { Zip } from '../zip/zip'
import {
  corner,
  elements,
  extension,
  parse,
  parseVml,
  readBytes,
  readText,
  relationshipsOf,
  EMU_PER_PIXEL,
} from './drawing'
import { emfToSvgDataUrl } from './emf'
import { wmfToSvgDataUrl } from './wmf'

/**
 * A picture in a modern workbook is spread over four parts: the sheet points at a
 * drawing, the drawing holds the anchors and image ids, its relationships point at
 * the media, and the media is the bytes. Each part is useless alone.
 */

export type ImageAnchor = {
  fromRow: number
  fromColumn: number
  fromRowOffset: number
  fromColumnOffset: number
  toRow: number
  toColumn: number
  toRowOffset: number
  toColumnOffset: number
  /** A data URL, or null when the format cannot be drawn in a browser. */
  src: string | null
  crop: ImageCrop | null
  order: number
}

export type ImageCrop = { left: number; top: number; right: number; bottom: number }

const DRAWN = new Map([
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['gif', 'image/gif'],
  ['webp', 'image/webp'],
  ['bmp', 'image/bmp'],
  ['svg', 'image/svg+xml'],
])

export async function readImages(zip: Zip, sheetPart: string): Promise<ImageAnchor[]> {
  const relationships = await relationshipsOf(zip, sheetPart)
  return [...(await fromDrawing(zip, relationships)), ...(await fromVml(zip, relationships))]
}

async function fromDrawing(zip: Zip, relationships: Map<string, string>): Promise<ImageAnchor[]> {
  const drawing = [...relationships.values()].find((target) => target.endsWith('.xml') && target.includes('/drawings/'))
  if (!drawing) return []

  const document = parse(await readText(zip, drawing))
  const media = await relationshipsOf(zip, drawing)
  const all = [...document.getElementsByTagName('*')]
  const anchors = [
    ...elements(document, 'twoCellAnchor'),
    ...elements(document, 'oneCellAnchor'),
  ]

  if (anchors.length > LIMITS.pictures) overLimit('picture', LIMITS.pictures)

  let bytes = 0
  const images: ImageAnchor[] = []

  for (const anchor of anchors) {
    const blip = elements(anchor, 'blip')[0]
    const id =
      blip?.getAttribute('r:embed') ??
      blip?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed')
    const target = id ? media.get(id) : undefined
    if (!target) continue

    const data = await readBytes(zip, target)
    bytes += data.length
    if (bytes > LIMITS.pictureBytes) overLimit('picture size', LIMITS.pictureBytes)

    const from = corner(anchor, 'from')
    const to = corner(anchor, 'to')
    if (!from) continue

    images.push({
      fromRow: from.row,
      fromColumn: from.column,
      fromRowOffset: from.rowOffset,
      fromColumnOffset: from.columnOffset,
      toRow: to?.row ?? from.row,
      toColumn: to?.column ?? from.column,
      toRowOffset: to?.rowOffset ?? from.rowOffset + extension(anchor, 'cy'),
      toColumnOffset: to?.columnOffset ?? from.columnOffset + extension(anchor, 'cx'),
      src: dataUrl(target, data),
      crop: cropOf(anchor),
      order: all.indexOf(anchor) * 1000,
    })
  }

  return images
}

const RELATIONSHIP_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const OFFICE_NS = 'urn:schemas-microsoft-com:office:office'

/** `a:srcRect` keeps part of the source: four sides in thousandths of a percent. */
function cropOf(anchor: Element): ImageCrop | null {
  const rect = elements(anchor, 'srcRect')[0]
  if (!rect) return null

  const side = (name: string) => Number(rect.getAttribute(name) ?? 0) / 100000
  const left = side('l')
  const top = side('t')
  const right = side('r')
  const bottom = side('b')
  if (![left, top, right, bottom].every((value) => Number.isFinite(value) && value >= 0)) return null
  if (left + right >= 1 || top + bottom >= 1) return null
  if (left + top + right + bottom === 0) return null

  return { left, top, right, bottom }
}

function dataUrl(path: string, bytes: Uint8Array): string | null {
  const extension = path.split('.').pop()?.toLowerCase() ?? ''
  if (extension === 'emf') return emfToSvgDataUrl(bytes)
  if (extension === 'wmf') return wmfToSvgDataUrl(bytes)
  const mime = DRAWN.get(extension)
  if (!mime) return null

  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:${mime};base64,${btoa(binary)}`
}

/** Excel also anchors pictures in the older VML form; draw those it can. */
async function fromVml(zip: Zip, relationships: Map<string, string>): Promise<ImageAnchor[]> {
  const vml = [...relationships.values()].find((target) => target.toLowerCase().endsWith('.vml'))
  if (!vml || !zip.entries.has(vml)) return []

  const media = await relationshipsOf(zip, vml)
  if (media.size === 0) return []

  const document = parseVml(await readText(zip, vml))
  if (!document) return []
  const all = [...document.getElementsByTagName('*')]
  const images: ImageAnchor[] = []
  let bytes = 0

  for (const shape of elements(document, 'shape')) {
    const data = elements(shape, 'imagedata')[0]
    if (!data) continue
    // Excel writes the modern `r:id` here and the older `o:relid`, often on the
    // same element in different files, so both are read.
    const id =
      data.getAttribute('r:id') ??
      data.getAttributeNS(RELATIONSHIP_NS, 'id') ??
      data.getAttribute('o:relid') ??
      data.getAttributeNS(OFFICE_NS, 'relid')
    const target = id ? media.get(id) : undefined
    if (!target) continue
    if (images.length >= LIMITS.pictures) overLimit('picture', LIMITS.pictures)

    const mediaBytes = await readBytes(zip, target)
    bytes += mediaBytes.length
    if (bytes > LIMITS.pictureBytes) overLimit('picture size', LIMITS.pictureBytes)

    // The anchor is eight numbers: left column, left offset, top row, top offset,
    // right column, right offset, bottom row, bottom offset, wrapped over lines.
    // VML counts pixels, which are converted to the internal EMU offsets.
    const anchor = (elements(shape, 'Anchor')[0]?.textContent ?? '')
      .split(',')
      .map((value) => Number(value.trim()))
    const placed = anchor.length >= 8 && anchor.every((value) => Number.isFinite(value))

    images.push({
      fromRow: placed ? anchor[2] : 0,
      fromColumn: placed ? anchor[0] : 0,
      fromRowOffset: placed ? anchor[3] * EMU_PER_PIXEL : 0,
      fromColumnOffset: placed ? anchor[1] * EMU_PER_PIXEL : 0,
      toRow: placed ? anchor[6] : 0,
      toColumn: placed ? anchor[4] : 0,
      toRowOffset: placed ? anchor[7] * EMU_PER_PIXEL : 0,
      toColumnOffset: placed ? anchor[5] * EMU_PER_PIXEL : 0,
      src: dataUrl(target, mediaBytes),
      crop: null,
      order: 1_000_000 + all.indexOf(shape) * 1000,
    })
  }

  return images
}

export { EMU_PER_PIXEL }

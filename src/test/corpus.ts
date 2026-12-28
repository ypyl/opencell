import { join } from 'node:path'
import { readFile } from 'node:fs/promises'

const root = process.env.OPENCELL_FIXTURES ?? ''

/** The corpus lives outside the repository, so every corpus test skips on CI. */
export const hasCorpus = root.length > 0

type Aliases = Record<string, string>

/**
 * The corpus folder may carry an `.aliases.json` beside its files mapping the
 * neutral fixture ids used by the tests to the local workbooks. The mapping
 * stays outside the repository with the workbooks it names.
 */
async function aliases(): Promise<Aliases> {
  if (!root) return {}
  try {
    const bytes = await readFile(join(root, '.aliases.json'))
    return JSON.parse(new TextDecoder().decode(bytes)) as Aliases
  } catch {
    return {}
  }
}

export async function fixture(...parts: string[]): Promise<Uint8Array> {
  const key = parts.join('/')
  const map = await aliases()
  const relative = map[key] ?? key
  return new Uint8Array(await readFile(join(root, ...relative.split('/'))))
}

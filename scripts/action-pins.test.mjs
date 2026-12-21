import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const directory = path.join(root, '.github', 'workflows')

test('workflow actions are pinned to full commit SHAs', () => {
  const files = readdirSync(directory).filter((name) => /\.ya?ml$/.test(name))
  assert.ok(files.length > 0, 'no workflow files found')
  let seen = 0

  for (const file of files) {
    const text = readFileSync(path.join(directory, file), 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const match = /^\s*(?:-\s+)?uses:\s*(\S+)/.exec(line)
      if (!match) continue
      const reference = match[1]
      if (reference.startsWith('./')) continue
      seen += 1
      assert.match(
        reference,
        /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+@[0-9a-f]{40}$/,
        `${file}: action ${reference} must be pinned to a full commit SHA`,
      )
    }
  }
  assert.ok(seen > 0, 'no remote workflow actions checked')
})

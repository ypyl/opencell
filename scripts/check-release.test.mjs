import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-release.mjs')

async function fixture(changelog) {
  const root = await mkdtemp(path.join(tmpdir(), 'check-release-'))
  await writeFile(path.join(root, 'CHANGELOG.md'), changelog)
  return root
}

function run(tag, cwd) {
  return spawnSync(process.execPath, [script, tag], {
    cwd,
    encoding: 'utf8',
  })
}

test('prints the version for a tag with a matching changelog heading', async () => {
  const root = await fixture('# Changelog\n\n## Unreleased\n\n## opencell-v1.2.3\n\n- item\n')
  try {
    const result = run('opencell-v1.2.3', root)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), '1.2.3')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a tag without the opencell-v prefix', async () => {
  const root = await fixture('# Changelog\n')
  try {
    const result = run('v1.2.3', root)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /must look like opencell-v1\.2\.3/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a malformed release version', async () => {
  const root = await fixture('# Changelog\n')
  try {
    const result = run('opencell-v1.2', root)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /must look like opencell-v1\.2\.3/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('rejects a tag whose changelog heading is missing', async () => {
  const root = await fixture('# Changelog\n\n## opencell-v1.2.2\n')
  try {
    const result = run('opencell-v1.2.3', root)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /no "## opencell-v1\.2\.3" heading/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json'), 'utf8'))

test('runtime and development dependencies are exact and match the lockfile', () => {
  for (const section of ['dependencies', 'devDependencies']) {
    const dependencies = pkg[section] ?? {}
    assert.ok(Object.keys(dependencies).length > 0, `${section} is empty`)

    for (const [name, spec] of Object.entries(dependencies)) {
      assert.match(
        spec,
        /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/,
        `${section}.${name} must be an exact version, got ${spec}`,
      )
      assert.equal(
        lock.packages[''][section]?.[name],
        spec,
        `${section}.${name} must match the package-lock root`,
      )
      assert.equal(
        lock.packages[`node_modules/${name}`]?.version,
        spec,
        `${section}.${name} must match the resolved locked version`,
      )
    }
  }
})

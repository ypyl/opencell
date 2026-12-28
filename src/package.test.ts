import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as entry from './index'

type PackageJson = {
  name: string
  private?: boolean
  files?: string[]
  exports?: Record<string, string | { types?: string; import?: string }>
  peerDependencies?: Record<string, string>
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as PackageJson

describe('the opencell package', () => {
  it('provides the viewer and its styles from the package', () => {
    expect(pkg.name).toBe('opencell')
    expect(pkg.private).toBeUndefined()
    expect(pkg.files).toEqual(['dist'])
    expect(pkg.exports?.['.']).toEqual({
      types: './dist/ui/OpencellViewer.d.ts',
      import: './dist/index.js',
    })
    expect(pkg.exports?.['./styles.css']).toBe('./dist/styles.css')
    expect(Object.keys(entry)).toEqual(['OpencellViewer'])
    expect(pkg.peerDependencies).toMatchObject({ react: expect.any(String), 'react-dom': expect.any(String) })
  })

  it('exposes no save operation from the package', () => {
    expect(Object.keys(pkg.exports ?? {})).toEqual(['.', './styles.css'])
    expect(Object.keys(entry).filter((name) => /save/i.test(name))).toEqual([])
    expect('save' in entry).toBe(false)
  })
})

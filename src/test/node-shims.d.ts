/**
 * The corpus helper reads files, and only a test does that. Declaring the three
 * Node APIs it uses keeps `@types/node` out of the project, because the product
 * itself never touches a filesystem.
 */
declare module 'node:fs/promises' {
  export function readFile(path: string): Promise<Uint8Array>
}

declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string
}

declare module 'node:path' {
  export function join(...parts: string[]): string
}

declare const process: { env: Record<string, string | undefined> }

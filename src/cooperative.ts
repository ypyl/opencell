const BUDGET_MS = 24
const CHECK_EVERY = 256
export const COOPERATIVE_TEXT_CHUNK = 32 * 1024

export function yieldToMain(): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

/** Stops a long read when a newer file choice replaces it. */
export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (!signal?.aborted) return
  const error = new Error('The workbook read was cancelled.')
  error.name = 'AbortError'
  throw error
}

/**
 * Returns a check that gives the page a turn when the read spends its work
 * budget. The check returns null while there is still room to run; when it
 * returns a promise, the caller awaits it before continuing.
 */
export function createYielder(
  signal?: AbortSignal,
  checkEvery = CHECK_EVERY,
): () => Promise<void> | null {
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
  let lastYield = now()
  let work = 0

  return () => {
    work += 1
    if (work < checkEvery) return null
    work = 0
    if (now() - lastYield < BUDGET_MS) return null
    throwIfAborted(signal)
    return (async () => {
      await yieldToMain()
      throwIfAborted(signal)
      lastYield = now()
    })()
  }
}

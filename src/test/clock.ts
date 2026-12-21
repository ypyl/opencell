import { vi } from 'vitest'

/**
 * Makes the cooperative yield budget expire at the first check, so a test can
 * prove the reader yields without depending on how fast the machine is.
 */
export function forceYieldClock(): () => void {
  let elapsed = 0
  const spy = vi.spyOn(performance, 'now').mockImplementation(() => {
    elapsed += 25
    return elapsed
  })
  return () => spy.mockRestore()
}

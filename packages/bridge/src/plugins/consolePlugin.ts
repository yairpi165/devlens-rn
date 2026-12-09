import { CONSOLE_LEVELS } from '../constants'
import type { Transport } from '../transport'
import type { ConsoleLevel } from '../types'
import { safeSerialize } from '../utils'

/**
 *
 */
export function installConsolePlugin(transport: Transport): () => void {
  const originals: Partial<Record<ConsoleLevel, (...args: unknown[]) => void>> = {}

  for (const level of CONSOLE_LEVELS) {
    originals[level] = console[level]

    console[level] = (...args: unknown[]) => {
      // Always call the original first
      originals[level]!(...args)

      try {
        transport.send({
          type: 'console',
          payload: {
            level,
            args: safeSerialize(args),
            timestamp: new Date().toISOString(),
          },
        })
      } catch {
        // Never break console
      }
    }
  }

  return () => {
    for (const level of CONSOLE_LEVELS) {
      if (originals[level]) {
        console[level] = originals[level]
      }
    }
  }
}

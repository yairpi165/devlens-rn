import { FULL_STATE_THROTTLE, MAX_ACTION_PAYLOAD_SIZE, MAX_DIFF_VALUE_SIZE } from '../constants'
import type { Transport } from '../transport'
import type { StateDiff, StoreEnhancer } from '../types'
import { truncateForSend } from '../utils'

type MinimalStore = {
  getState: () => Record<string, unknown>
  dispatch: (action: { type: string; [key: string]: unknown }) => unknown
}

/* istanbul ignore next -- setImmediate always exists in RN + Node; setTimeout is a pure fallback */
const schedule = typeof setImmediate === 'function' ? setImmediate : setTimeout

function computeDiff(prev: Record<string, unknown>, next: Record<string, unknown>): StateDiff {
  const diff: StateDiff = { added: {}, removed: {}, changed: {} }

  const allKeys = new Set([...Object.keys(prev), ...Object.keys(next)])

  for (const key of allKeys) {
    const hadKey = key in prev
    const hasKey = key in next

    if (!hadKey && hasKey) {
      diff.added[key] = truncateForSend(next[key], MAX_DIFF_VALUE_SIZE)
    } else if (hadKey && !hasKey) {
      diff.removed[key] = truncateForSend(prev[key], MAX_DIFF_VALUE_SIZE)
    } else if (hadKey && hasKey && prev[key] !== next[key]) {
      diff.changed[key] = {
        before: truncateForSend(prev[key], MAX_DIFF_VALUE_SIZE),
        after: truncateForSend(next[key], MAX_DIFF_VALUE_SIZE),
      }
    }
  }

  return diff
}

/**
 *
 */
export function createReduxEnhancer(transport: Transport): StoreEnhancer {
  return ((createStore: (...args: unknown[]) => MinimalStore) =>
    (reducer: unknown, preloadedState: unknown) => {
      const store = createStore(reducer, preloadedState)
      const originalDispatch = store.dispatch

      let stateChanged = false
      let fullStateTimer: ReturnType<typeof setTimeout> | null = null

      function sendFullState(): void {
        /* istanbul ignore if -- defensive guard, stateChanged always true when called from timer */
        if (!stateChanged) return
        stateChanged = false
        schedule(() => {
          try {
            transport.send({
              type: 'full_state',
              payload: {
                state: store.getState(),
                timestamp: new Date().toISOString(),
              },
            })
          } catch {
            // Never crash the app
          }
        })
      }

      function scheduleFullState(): void {
        stateChanged = true
        if (fullStateTimer) return
        fullStateTimer = setTimeout(() => {
          fullStateTimer = null
          sendFullState()
        }, FULL_STATE_THROTTLE)
      }

      transport.onConnect(() => {
        try {
          transport.send({
            type: 'full_state',
            payload: {
              state: store.getState(),
              timestamp: new Date().toISOString(),
            },
          })
        } catch {
          // Never crash the app
        }
      })

      store.dispatch = (action: { type: string; [key: string]: unknown }) => {
        const prevState = store.getState()
        const result = originalDispatch(action)
        const nextState = store.getState()

        schedule(() => {
          try {
            const diff = computeDiff(
              prevState as Record<string, unknown>,
              nextState as Record<string, unknown>,
            )

            const hasDiff =
              Object.keys(diff.added).length > 0 ||
              Object.keys(diff.removed).length > 0 ||
              Object.keys(diff.changed).length > 0

            transport.send({
              type: 'action',
              payload: {
                type: action.type ?? String(action),
                action: truncateForSend(action, MAX_ACTION_PAYLOAD_SIZE) as
                  | Record<string, unknown>
                  | string
                  | undefined,
                timestamp: new Date().toISOString(),
                stateDiff: hasDiff ? diff : undefined,
              },
            })

            scheduleFullState()
          } catch {
            // Never crash the app
          }
        })

        return result
      }

      return store
    }) as unknown as StoreEnhancer
}

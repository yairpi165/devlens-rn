import { MAX_ANALYTICS_PROPS_SIZE } from '../constants'
import type { Transport } from '../transport'
import type { AnalyticsTracker } from '../types'
import { truncateForSend } from '../utils'

/**
 * Returns a decorator that wraps the app's analytics tracker. The wrapped
 * tracker forwards to the real one first (so analytics behavior is unchanged
 * even if dev-tools errors), then reports the event to the dev-tools server.
 */
export function createAnalyticsTracker(
  transport: Transport,
): (fn: AnalyticsTracker) => AnalyticsTracker {
  return (fn: AnalyticsTracker): AnalyticsTracker =>
    (name, props) => {
      fn(name, props)
      try {
        const truncated =
          props === undefined ? undefined : truncateForSend(props, MAX_ANALYTICS_PROPS_SIZE)
        const safeProps: Record<string, unknown> | undefined =
          truncated === undefined || (typeof truncated === 'object' && truncated !== null)
            ? (truncated as Record<string, unknown> | undefined)
            : { _truncated: String(truncated) }
        transport.send({
          type: 'analytics',
          payload: {
            name,
            props: safeProps,
            timestamp: new Date().toISOString(),
          },
        })
      } catch {
        // Never break analytics
      }
    }
}

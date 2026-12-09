import type { AnalyticsEvent } from '../../store'

/**
 * Filters analytics events by a free-text query across the event name and its props.
 */
export function filterAnalyticsEvents(events: AnalyticsEvent[], query: string): AnalyticsEvent[] {
  const q = query.trim().toLowerCase()
  if (!q) return events
  return events.filter((e) => {
    const haystack = `${e.name} ${e.props ? JSON.stringify(e.props) : ''}`.toLowerCase()
    return haystack.includes(q)
  })
}

/**
 * Formats an event timestamp as a local time string, falling back to the raw
 * value when the timestamp is unparseable (avoids rendering "Invalid Date").
 */
export function formatEventTime(timestamp: string): string {
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleTimeString()
}

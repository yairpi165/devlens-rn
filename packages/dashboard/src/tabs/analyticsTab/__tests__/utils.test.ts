import type { AnalyticsEvent } from '../../../store'
import { filterAnalyticsEvents, formatEventTime } from '../utils'

const ts = '2026-06-29T00:00:00.000Z'
const events: AnalyticsEvent[] = [
  { name: 'screen_view', props: { screen: 'Home' }, timestamp: ts },
  { name: 'tap_button', props: { id: 'checkout' }, timestamp: ts },
]

describe('filterAnalyticsEvents', () => {
  it('returns all events when query is empty', () => {
    expect(filterAnalyticsEvents(events, '')).toHaveLength(2)
  })

  it('matches on event name (case-insensitive)', () => {
    expect(filterAnalyticsEvents(events, 'SCREEN')).toEqual([events[0]])
  })

  it('matches on prop values', () => {
    expect(filterAnalyticsEvents(events, 'checkout')).toEqual([events[1]])
  })

  it('returns empty when nothing matches', () => {
    expect(filterAnalyticsEvents(events, 'nope')).toEqual([])
  })
})

describe('formatEventTime', () => {
  it('formats a parseable timestamp as a local time string', () => {
    const out = formatEventTime('2026-06-29T12:34:56.000Z')
    expect(out).not.toBe('2026-06-29T12:34:56.000Z')
    expect(out.length).toBeGreaterThan(0)
  })

  it('falls back to the raw value for an unparseable timestamp', () => {
    expect(formatEventTime('not-a-real-date')).toBe('not-a-real-date')
  })
})

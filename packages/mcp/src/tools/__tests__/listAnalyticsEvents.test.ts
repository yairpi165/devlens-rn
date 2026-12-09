import { stateStore } from 'rn-devlens-shared'

import type { ToolContext } from '../../types'
import { listAnalyticsEvents } from '../listAnalyticsEvents'

const context: ToolContext = {
  requestSnapshot: async () => ({}) as never,
  queryState: async () => undefined,
  isAppConnected: () => true,
}

describe('list_analytics_events', () => {
  beforeEach(() => stateStore.clear())

  it('lists recorded analytics events newest-first', async () => {
    stateStore.pushAnalyticsEvent({ name: 'screen_view', timestamp: '2026-06-29T00:00:00.000Z' })
    stateStore.pushAnalyticsEvent({
      name: 'tap',
      props: { id: 1 },
      timestamp: '2026-06-29T00:00:01.000Z',
    })

    const result = await listAnalyticsEvents.handler({}, context)

    expect(result.isError).toBeFalsy()
    const text = result.content[0].text
    expect(text).toContain('tap')
    expect(text).toContain('screen_view')
    expect(text.indexOf('tap')).toBeLessThan(text.indexOf('screen_view'))
  })

  it('filters by name pattern', async () => {
    stateStore.pushAnalyticsEvent({ name: 'screen_view', timestamp: '2026-06-29T00:00:00.000Z' })
    stateStore.pushAnalyticsEvent({ name: 'tap_button', timestamp: '2026-06-29T00:00:01.000Z' })

    const result = await listAnalyticsEvents.handler({ pattern: '^tap' }, context)

    expect(result.content[0].text).toContain('tap_button')
    expect(result.content[0].text).not.toContain('screen_view')
  })

  it('reports when there are no events', async () => {
    const result = await listAnalyticsEvents.handler({}, context)
    expect(result.content[0].text).toContain('No analytics events')
  })

  it('returns an error for an invalid regex pattern', async () => {
    stateStore.pushAnalyticsEvent({ name: 'tap', timestamp: '2026-06-29T00:00:00.000Z' })
    const result = await listAnalyticsEvents.handler({ pattern: '[' }, context)
    expect(result.isError).toBe(true)
  })

  it('respects an explicit positive limit', async () => {
    stateStore.pushAnalyticsEvent({ name: 'older_evt', timestamp: '2026-06-29T00:00:00.000Z' })
    stateStore.pushAnalyticsEvent({ name: 'newer_evt', timestamp: '2026-06-29T00:00:01.000Z' })

    const result = await listAnalyticsEvents.handler({ limit: 1 }, context)

    expect(result.content[0].text).toContain('Last 1 analytics events')
    expect(result.content[0].text).toContain('newer_evt')
    expect(result.content[0].text).not.toContain('older_evt')
  })

  it('falls back to the raw timestamp when it is unparseable', async () => {
    stateStore.pushAnalyticsEvent({ name: 'weird_time', timestamp: 'not-a-date' })

    const result = await listAnalyticsEvents.handler({}, context)

    expect(result.content[0].text).toContain('not-a-date')
  })

  it('treats limit=0 as the default rather than returning an empty result', async () => {
    stateStore.pushAnalyticsEvent({ name: 'tap', timestamp: '2026-06-29T00:00:00.000Z' })
    const result = await listAnalyticsEvents.handler({ limit: 0 }, context)
    expect(result.content[0].text).toContain('tap')
    expect(result.content[0].text).not.toContain('No analytics events')
  })
})

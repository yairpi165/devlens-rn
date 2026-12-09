import type { Transport } from '../../transport'
import { createAnalyticsTracker } from '../analyticsPlugin'

function fakeTransport(): {
  transport: Transport
  sent: Array<{ type: string; payload: unknown }>
} {
  const sent: Array<{ type: string; payload: unknown }> = []
  const transport = {
    send: (m: { type: string; payload: unknown }) => sent.push(m),
  } as unknown as Transport
  return { transport, sent }
}

describe('createAnalyticsTracker', () => {
  it('forwards the call to the real tracker with the same args', () => {
    const { transport } = fakeTransport()
    const real = jest.fn()
    const tracked = createAnalyticsTracker(transport)(real)

    tracked('purchase', { sku: 'abc' })

    expect(real).toHaveBeenCalledWith('purchase', { sku: 'abc' })
  })

  it('sends an analytics message with name, props and a timestamp', () => {
    const { transport, sent } = fakeTransport()
    const tracked = createAnalyticsTracker(transport)(() => {})

    tracked('screen_view', { screen: 'Home' })

    expect(sent).toHaveLength(1)
    expect(sent[0].type).toBe('analytics')
    expect(sent[0].payload).toMatchObject({ name: 'screen_view', props: { screen: 'Home' } })
    expect(typeof (sent[0].payload as { timestamp: string }).timestamp).toBe('string')
  })

  it('reports oversized props as a _truncated string instead of the raw object', () => {
    const { transport, sent } = fakeTransport()
    const tracked = createAnalyticsTracker(transport)(() => {})
    const huge = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`k${i}`, i]))

    tracked('big_event', huge)

    expect(sent).toHaveLength(1)
    const props = (sent[0].payload as { props: Record<string, unknown> }).props
    expect(props).toEqual({ _truncated: expect.stringContaining('too large') })
  })

  it('never throws and still calls the real tracker when send fails', () => {
    const transport = {
      send: () => {
        throw new Error('boom')
      },
    } as unknown as Transport
    const real = jest.fn()
    const tracked = createAnalyticsTracker(transport)(real)

    expect(() => tracked('evt')).not.toThrow()
    expect(real).toHaveBeenCalledWith('evt', undefined)
  })
})

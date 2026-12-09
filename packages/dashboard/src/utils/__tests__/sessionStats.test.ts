import type { SessionStatsInput } from '../../types'
import { computeSessionStats } from '../sessionStats'

const ts = '2026-06-29T00:00:00.000Z'

function input(overrides: Partial<SessionStatsInput> = {}): SessionStatsInput {
  return {
    actions: [],
    networkEntries: [],
    consoleEntries: [],
    analyticsEvents: [],
    currentState: null,
    ...overrides,
  }
}

describe('computeSessionStats', () => {
  it('returns zeroed stats for empty input', () => {
    const s = computeSessionStats(input())
    expect(s).toEqual({
      actionCount: 0,
      topActionTypes: [],
      networkCount: 0,
      errorResponseCount: 0,
      avgResponseMs: 0,
      consoleErrorCount: 0,
      analyticsEventCount: 0,
      stateKeyCount: 0,
    })
  })

  it('counts actions and ranks top action types descending', () => {
    const s = computeSessionStats(
      input({
        actions: [
          { type: 'A', timestamp: ts },
          { type: 'A', timestamp: ts },
          { type: 'B', timestamp: ts },
        ],
      }),
    )
    expect(s.actionCount).toBe(3)
    expect(s.topActionTypes[0]).toEqual({ type: 'A', count: 2 })
    expect(s.topActionTypes[1]).toEqual({ type: 'B', count: 1 })
  })

  it('counts error responses and averages response durations (rounded)', () => {
    const s = computeSessionStats(
      input({
        networkEntries: [
          {
            request: { id: '1', method: 'GET', url: 'u', headers: {}, timestamp: ts },
            response: { id: '1', status: 200, headers: {}, duration: 100, timestamp: ts },
          },
          {
            request: { id: '2', method: 'GET', url: 'u', headers: {}, timestamp: ts },
            response: { id: '2', status: 500, headers: {}, duration: 201, timestamp: ts },
          },
          { request: { id: '3', method: 'GET', url: 'u', headers: {}, timestamp: ts } },
        ],
      }),
    )
    expect(s.networkCount).toBe(3)
    expect(s.errorResponseCount).toBe(1)
    expect(s.avgResponseMs).toBe(151) // round((100 + 201) / 2)
  })

  it('caps topActionTypes at 5 even when more than 5 distinct types are present', () => {
    const s = computeSessionStats(
      input({
        actions: ['A', 'B', 'C', 'D', 'E', 'F'].map((type) => ({ type, timestamp: ts })),
      }),
    )
    expect(s.topActionTypes.length).toBe(5)
  })

  it('counts console errors, analytics events and top-level state keys', () => {
    const s = computeSessionStats(
      input({
        consoleEntries: [
          { level: 'error', args: [], timestamp: ts },
          { level: 'log', args: [], timestamp: ts },
        ],
        analyticsEvents: [{ name: 'e', timestamp: ts }],
        currentState: { user: {}, cart: {} },
      }),
    )
    expect(s.consoleErrorCount).toBe(1)
    expect(s.analyticsEventCount).toBe(1)
    expect(s.stateKeyCount).toBe(2)
  })
})

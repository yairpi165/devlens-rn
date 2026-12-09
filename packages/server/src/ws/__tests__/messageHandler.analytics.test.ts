import { stateStore } from 'rn-devlens-shared'

import type { ServerToDashboardMessage } from '../../types'
import { handleAppMessage } from '../messageHandler'

describe('handleAppMessage — analytics', () => {
  beforeEach(() => stateStore.clear())

  it('stores the analytics event and broadcasts it', () => {
    const broadcasts: ServerToDashboardMessage[] = []
    const raw = JSON.stringify({
      type: 'analytics',
      payload: { name: 'tap', props: { id: 1 }, timestamp: '2026-06-29T00:00:00.000Z' },
    })

    handleAppMessage(raw, {
      broadcastToDashboards: (m) => broadcasts.push(m),
      onSnapshotResult: () => {},
      onQueryStateResult: () => {},
    })

    expect(stateStore.analyticsEvents).toHaveLength(1)
    expect(stateStore.analyticsEvents[0].name).toBe('tap')
    expect(broadcasts).toEqual([
      {
        type: 'analytics',
        payload: { name: 'tap', props: { id: 1 }, timestamp: '2026-06-29T00:00:00.000Z' },
      },
    ])
  })
})

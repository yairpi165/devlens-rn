/**
 * Integration tests: Snapshot request/response and state query round-trips.
 *
 * Tests the MCP-facing API (requestSnapshot, queryState) using real servers
 * and real WebSocket connections. The bridge client simulates the RN app
 * responding to snapshot/query requests.
 *
 * Uses REAL servers and REAL WebSocket connections — no mocks.
 */

import { stateStore } from '../../store/stateStore'

import {
  makeQueryStateResult,
  makeSnapshotResult,
  resetFactoryCounters,
} from './helpers/messageFactories'
import { startTestServer, type TestServer } from './helpers/serverLifecycle'
import { TestBridgeClient, TestDashboardClient } from './helpers/wsClient'

jest.setTimeout(10_000)

let server: TestServer

beforeEach(async () => {
  resetFactoryCounters()
  server = await startTestServer()
})

afterEach(async () => {
  await server.close()
})

// ── Helpers ──────────────────────────────────────────────────────────────

function tick(ms = 100): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('snapshot: server.devlens.requestSnapshot()', () => {
  it('server sends { type: "snapshot" } to bridge, bridge responds, promise resolves with data', async () => {
    const bridge = await TestBridgeClient.connect(server.port)

    // Set up the bridge to respond to the snapshot request
    const snapshotData = makeSnapshotResult({
      fullState: { auth: { token: 'real-token' }, cart: { items: [1, 2, 3] } },
      stateKeys: ['auth', 'cart'],
      mmkv: {
        plain: { keys: ['theme'], data: { theme: 'dark' } },
        encrypted: { keys: ['pin'], data: { pin: '1234' } },
      },
    })

    // When bridge receives a snapshot request, respond with snapshot_result
    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'snapshot') {
        bridge.send(snapshotData)
      }
    })

    // Call requestSnapshot — this sends { type: 'snapshot' } to the bridge
    const result = await server.devlens.requestSnapshot()

    // Verify the resolved data matches exactly
    expect(result.meta).toEqual(snapshotData.payload.meta)
    expect(result.stateKeys).toEqual(['auth', 'cart'])
    expect(result.fullState).toEqual({ auth: { token: 'real-token' }, cart: { items: [1, 2, 3] } })
    expect(result.mmkv.plain).toEqual({ keys: ['theme'], data: { theme: 'dark' } })
    expect(result.mmkv.encrypted).toEqual({ keys: ['pin'], data: { pin: '1234' } })

    // Verify that the bridge actually received the snapshot request
    const snapshotReq = bridge.received.find((m) => m.type === 'snapshot')
    expect(snapshotReq).toBeDefined()

    await bridge.close()
  })

  it('snapshot data is stored in stateStore', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const snapshotData = makeSnapshotResult()

    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'snapshot') {
        bridge.send(snapshotData)
      }
    })

    await server.devlens.requestSnapshot()

    expect(stateStore.latestSnapshot).not.toBeNull()
    expect(stateStore.latestSnapshot!.meta).toEqual(snapshotData.payload.meta)
    expect(stateStore.latestSnapshot!.fullState).toEqual(snapshotData.payload.fullState)
    expect(stateStore.latestSnapshot!.mmkv).toEqual(snapshotData.payload.mmkv)

    await bridge.close()
  })

  it('snapshot result is broadcast to all dashboards', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const dashboard1 = await TestDashboardClient.connect(server.port)
    const dashboard2 = await TestDashboardClient.connect(server.port)

    const snapshotData = makeSnapshotResult()

    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'snapshot') {
        bridge.send(snapshotData)
      }
    })

    await server.devlens.requestSnapshot()

    // Both dashboards should have received the snapshot_result
    const [snap1, snap2] = await Promise.all([
      dashboard1.waitForMessage('snapshot_result'),
      dashboard2.waitForMessage('snapshot_result'),
    ])

    expect(snap1.type).toBe('snapshot_result')
    expect(snap2.type).toBe('snapshot_result')
    expect((snap1.payload as { meta: { platform: string } }).meta.platform).toBe('ios')
    expect((snap2.payload as { meta: { platform: string } }).meta.platform).toBe('ios')

    await bridge.close()
    await dashboard1.close()
    await dashboard2.close()
  })

  it('requestSnapshot rejects when no app connected', async () => {
    // No bridge connected
    await expect(server.devlens.requestSnapshot()).rejects.toThrow('App not connected')
  })

  it('requestSnapshot rejects when bridge is disconnected', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    expect(server.devlens.isAppConnected()).toBe(true)

    await bridge.close()
    await tick(100)

    expect(server.devlens.isAppConnected()).toBe(false)
    await expect(server.devlens.requestSnapshot()).rejects.toThrow('App not connected')
  })
})

describe('snapshot: dashboard requests snapshot', () => {
  it('dashboard sends request_snapshot -> forwarded to bridge', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const dashboard = await TestDashboardClient.connect(server.port)

    // Clear any auto-snapshot message that may have been received
    bridge.received.length = 0

    // Dashboard requests a snapshot
    dashboard.send({ type: 'request_snapshot' })

    // Bridge should receive { type: 'snapshot' }
    const snapshotReq = await bridge.waitForMessage('snapshot')
    expect(snapshotReq.type).toBe('snapshot')

    await bridge.close()
    await dashboard.close()
  })
})

describe('queryState', () => {
  it('queryState sends query to bridge, bridge responds, promise resolves with value', async () => {
    const bridge = await TestBridgeClient.connect(server.port)

    // Bridge responds to query_state requests
    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'query_state') {
        bridge.send(makeQueryStateResult(msg.requestId, 'user@example.com'))
      }
    })

    const result = await server.devlens.queryState('user.email')
    expect(result).toBe('user@example.com')

    // Verify the bridge received the correct query
    const queryMsg = bridge.received.find((m) => m.type === 'query_state')
    expect(queryMsg).toBeDefined()
    expect((queryMsg as unknown as { path: string }).path).toBe('user.email')
    expect((queryMsg as unknown as { requestId: string }).requestId).toBeDefined()

    await bridge.close()
  })

  it('queryState returns complex nested values', async () => {
    const bridge = await TestBridgeClient.connect(server.port)

    const complexValue = {
      profile: {
        name: 'Alice',
        settings: { notifications: true, theme: 'dark' },
        friends: [
          { id: 1, name: 'Bob' },
          { id: 2, name: 'Charlie' },
        ],
      },
    }

    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'query_state') {
        bridge.send(makeQueryStateResult(msg.requestId, complexValue))
      }
    })

    const result = await server.devlens.queryState('user.profile')
    expect(result).toEqual(complexValue)

    await bridge.close()
  })

  it('queryState returns null when path resolves to null', async () => {
    const bridge = await TestBridgeClient.connect(server.port)

    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'query_state') {
        bridge.send(makeQueryStateResult(msg.requestId, null))
      }
    })

    const result = await server.devlens.queryState('user.nonexistent')
    expect(result).toBeNull()

    await bridge.close()
  })

  it('queryState rejects when no app connected', async () => {
    await expect(server.devlens.queryState('any.path')).rejects.toThrow('App not connected')
  })

  it('queryState timeout: no response -> rejects after 5s', async () => {
    // Connect with real timers first, since WS connection depends on real I/O
    const bridge = await TestBridgeClient.connect(server.port)
    // Bridge intentionally does NOT respond to query_state

    // Switch to fake timers AFTER the connection is established
    jest.useFakeTimers()

    const queryPromise = server.devlens.queryState('user.email')

    // Advance timers past the 5s timeout
    jest.advanceTimersByTime(5100)

    await expect(queryPromise).rejects.toThrow('State query timed out')

    jest.useRealTimers()
    await bridge.close()
  })

  it('multiple concurrent queryState calls each resolve independently', async () => {
    const bridge = await TestBridgeClient.connect(server.port)

    // Bridge responds to each query_state with a value based on the path
    bridge.ws.on('message', (data) => {
      const msg = JSON.parse(data.toString())
      if (msg.type === 'query_state') {
        const value = msg.path === 'user.name' ? 'Alice' : msg.path === 'user.age' ? 30 : 'unknown'
        bridge.send(makeQueryStateResult(msg.requestId, value))
      }
    })

    const [name, age] = await Promise.all([
      server.devlens.queryState('user.name'),
      server.devlens.queryState('user.age'),
    ])

    expect(name).toBe('Alice')
    expect(age).toBe(30)

    await bridge.close()
  })
})

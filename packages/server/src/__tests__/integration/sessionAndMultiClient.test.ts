/**
 * Integration tests: Session management and multi-client behavior.
 *
 * Verifies session lifecycle (new bridge clears data), multi-dashboard
 * broadcasting, disconnect handling, and bridge replacement.
 *
 * Uses REAL servers and REAL WebSocket connections — no mocks.
 */

import WebSocket from 'ws'

import { stateStore } from '../../store/stateStore'

import {
  makeAction,
  makeConsole,
  makeFullState,
  makeNavState,
  makeNetworkRequest,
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

describe('session management: new bridge connection', () => {
  it('new bridge connection clears previous session data', async () => {
    // Connect first bridge and send some data
    const bridge1 = await TestBridgeClient.connect(server.port)
    bridge1.send(makeAction('OLD_ACTION', { payload: { from: 'bridge1' } }))
    bridge1.send(makeConsole('log', ['old log']))
    bridge1.send(makeNetworkRequest('old-req-1', 'GET', 'https://old.example.com'))
    bridge1.send(makeNavState('OldScreen'))

    await tick(200)

    // Verify data exists
    expect(stateStore.actions).toHaveLength(1)
    expect(stateStore.consoleEntries).toHaveLength(1)
    expect(stateStore.requests).toHaveLength(1)
    expect(stateStore.navState).not.toBeNull()

    // Connect second bridge — this should clear everything
    const bridge2 = await TestBridgeClient.connect(server.port)

    await tick(200)

    // All previous session data should be cleared
    expect(stateStore.actions).toHaveLength(0)
    expect(stateStore.consoleEntries).toHaveLength(0)
    expect(stateStore.requests).toHaveLength(0)
    expect(stateStore.navState).toBeNull()
    expect(stateStore.currentState).toBeNull()
    expect(stateStore.latestSnapshot).toBeNull()

    // New bridge should work normally
    bridge2.send(makeAction('NEW_ACTION', { payload: { from: 'bridge2' } }))
    await tick(100)
    expect(stateStore.actions).toHaveLength(1)
    expect(stateStore.actions[0].type).toBe('NEW_ACTION')

    await bridge1.close()
    await bridge2.close()
  })

  it('dashboard receives session_start when new bridge connects', async () => {
    const bridge1 = await TestBridgeClient.connect(server.port)
    const dashboard = await TestDashboardClient.connect(server.port)

    // Connect a second bridge — dashboard should get session_start
    const bridge2 = await TestBridgeClient.connect(server.port)

    const sessionMsg = await dashboard.waitForMessage('session_start')
    expect(sessionMsg.type).toBe('session_start')
    expect((sessionMsg.payload as { timestamp: string }).timestamp).toBeDefined()

    await bridge1.close()
    await bridge2.close()
    await dashboard.close()
  })
})

describe('session management: dashboard init', () => {
  it('dashboard connects after data exists -> init contains all existing data', async () => {
    const bridge = await TestBridgeClient.connect(server.port)

    // Send various data types
    const action = makeAction('INIT_TEST', { payload: { value: 123 } })
    bridge.send(action)
    bridge.send(makeFullState({ count: 123 }))
    bridge.send(makeNetworkRequest('init-net-1', 'PUT', 'https://api.example.com/update'))
    bridge.send(makeConsole('error', ['initialization error']))
    bridge.send(makeNavState('DashboardScreen'))

    await tick(300)

    // NOW connect the dashboard — it should get all existing data in init
    const dashboard = await TestDashboardClient.connect(server.port)
    const init = dashboard.initPayload as {
      actions: Array<{ type: string }>
      requests: Array<{ request: { id: string } }>
      consoleEntries: Array<{ level: string }>
      navState: { currentRoute: string } | null
      currentState: Record<string, unknown> | null
      appConnected: boolean
    }

    expect(init.actions).toHaveLength(1)
    expect(init.actions[0].type).toBe('INIT_TEST')

    expect(init.requests).toHaveLength(1)
    expect(init.requests[0].request.id).toBe('init-net-1')

    expect(init.consoleEntries).toHaveLength(1)
    expect(init.consoleEntries[0].level).toBe('error')

    expect(init.navState).not.toBeNull()
    expect(init.navState!.currentRoute).toBe('DashboardScreen')

    expect(init.currentState).toEqual({ count: 123 })
    expect(init.appConnected).toBe(true)

    await bridge.close()
    await dashboard.close()
  })

  it('dashboard init shows appConnected:false when no bridge is connected', async () => {
    // No bridge connected — just connect a dashboard
    const dashboard = await TestDashboardClient.connect(server.port)
    const init = dashboard.initPayload as { appConnected: boolean }

    expect(init.appConnected).toBe(false)

    await dashboard.close()
  })
})

describe('multi-client: broadcasting', () => {
  it('3 dashboards all receive broadcasts from bridge', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const dashboard1 = await TestDashboardClient.connect(server.port)
    const dashboard2 = await TestDashboardClient.connect(server.port)
    const dashboard3 = await TestDashboardClient.connect(server.port)

    const actionMsg = makeAction('BROADCAST_TEST', { payload: { data: 'shared' } })
    bridge.send(actionMsg)

    // All 3 dashboards should receive the action
    const [msg1, msg2, msg3] = await Promise.all([
      dashboard1.waitForMessage('action'),
      dashboard2.waitForMessage('action'),
      dashboard3.waitForMessage('action'),
    ])

    for (const msg of [msg1, msg2, msg3]) {
      expect(msg.type).toBe('action')
      const payload = msg.payload as { type: string; payload: { data: string } }
      expect(payload.type).toBe('BROADCAST_TEST')
      expect(payload.payload).toEqual({ data: 'shared' })
    }

    await bridge.close()
    await dashboard1.close()
    await dashboard2.close()
    await dashboard3.close()
  })

  it('dashboard disconnect does not affect other dashboards', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const dashboard1 = await TestDashboardClient.connect(server.port)
    const dashboard2 = await TestDashboardClient.connect(server.port)
    const dashboard3 = await TestDashboardClient.connect(server.port)

    // Disconnect dashboard2
    await dashboard2.close()
    await tick(100)

    // Send an action — dashboard1 and dashboard3 should still receive it
    bridge.send(makeAction('AFTER_DISCONNECT', { payload: { still: 'working' } }))

    const [msg1, msg3] = await Promise.all([
      dashboard1.waitForMessage('action'),
      dashboard3.waitForMessage('action'),
    ])

    expect((msg1.payload as { type: string }).type).toBe('AFTER_DISCONNECT')
    expect((msg3.payload as { type: string }).type).toBe('AFTER_DISCONNECT')

    await bridge.close()
    await dashboard1.close()
    await dashboard3.close()
  })
})

describe('disconnect handling', () => {
  it('bridge disconnect -> dashboards get app_status { connected: false }', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const dashboard = await TestDashboardClient.connect(server.port)

    // Verify app is initially connected (from init)
    const init = dashboard.initPayload as { appConnected: boolean }
    expect(init.appConnected).toBe(true)

    // Disconnect the bridge
    await bridge.close()

    // Dashboard should receive app_status with connected: false
    const statusMsg = await dashboard.waitForMessage('app_status')
    expect(statusMsg.type).toBe('app_status')
    expect((statusMsg.payload as { connected: boolean }).connected).toBe(false)

    await dashboard.close()
  })

  it('previous bridge is force-closed when new bridge connects', async () => {
    const bridge1 = await TestBridgeClient.connect(server.port)

    // Track if bridge1's socket gets closed
    const bridge1ClosedPromise = new Promise<void>((resolve) => {
      bridge1.ws.on('close', () => resolve())
    })

    // Connect a new bridge — should force-close the old one
    const bridge2 = await TestBridgeClient.connect(server.port)

    // bridge1 should be closed
    await expect(bridge1ClosedPromise).resolves.toBeUndefined()
    expect(
      bridge1.ws.readyState === WebSocket.CLOSED || bridge1.ws.readyState === WebSocket.CLOSING,
    ).toBe(true)

    // bridge2 should be functional
    const dashboard = await TestDashboardClient.connect(server.port)
    bridge2.send(makeAction('FROM_NEW_BRIDGE'))

    const msg = await dashboard.waitForMessage('action')
    expect((msg.payload as { type: string }).type).toBe('FROM_NEW_BRIDGE')

    await bridge2.close()
    await dashboard.close()
  })

  it('multiple dashboards receive app_status when bridge disconnects', async () => {
    const bridge = await TestBridgeClient.connect(server.port)
    const dashboard1 = await TestDashboardClient.connect(server.port)
    const dashboard2 = await TestDashboardClient.connect(server.port)

    await bridge.close()

    const [status1, status2] = await Promise.all([
      dashboard1.waitForMessage('app_status'),
      dashboard2.waitForMessage('app_status'),
    ])

    expect((status1.payload as { connected: boolean }).connected).toBe(false)
    expect((status2.payload as { connected: boolean }).connected).toBe(false)

    await dashboard1.close()
    await dashboard2.close()
  })
})

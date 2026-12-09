/**
 * Comprehensive tests for packages/server/src/ws/server.ts
 *
 * The module under test has module-level mutable state (appSocket,
 * dashboardSockets, pending promises). To prevent cross-test leakage
 * we track every mock socket created during a test and fire their
 * 'close' event in afterEach, which removes them from the module's
 * internal Set/reference before the next test begins.
 *
 * We mock 'ws' (WebSocket / WebSocketServer) and '../store/stateStore'
 * to isolate the unit under test from real I/O.
 */

import type { Server as HttpServer } from 'http'

import type {
  ActionPayload,
  AnalyticsEventPayload,
  ConsolePayload,
  NavStatePayload,
  NetworkRequestPayload,
  NetworkResponsePayload,
  SagaEffectPayload,
  SnapshotData,
} from '../types'

// ── Mock WebSocket constants & class ──────────────────────────────────

const WS_OPEN = 1
const WS_CLOSED = 3

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const allMockSockets: any[] = []

/** Minimal mock that tracks .send() calls and exposes .on() handlers */
function createMockSocket(readyState = WS_OPEN) {
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = {}
  const socket = {
    readyState,
    send: jest.fn(),
    close: jest.fn(),
    on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
      if (!handlers[event]) handlers[event] = []
      handlers[event].push(cb)
    }),
    removeAllListeners: jest.fn(() => {
      for (const key of Object.keys(handlers)) {
        delete handlers[key]
      }
    }),
    // Helper: fire an event registered via .on()
    _emit(event: string, ...args: unknown[]) {
      for (const cb of handlers[event] ?? []) {
        cb(...args)
      }
    },
  }
  allMockSockets.push(socket)
  return socket
}

type MockSocket = ReturnType<typeof createMockSocket>

// ── Mock WebSocketServer ──────────────────────────────────────────────

let wssConnectionHandler: ((ws: MockSocket, req: { url: string }) => void) | null = null

const mockWssInstance = {
  on: jest.fn((event: string, cb: (...args: unknown[]) => void) => {
    if (event === 'connection') {
      wssConnectionHandler = cb as typeof wssConnectionHandler
    }
  }),
}

jest.mock('ws', () => ({
  WebSocket: { OPEN: WS_OPEN, CLOSED: WS_CLOSED },
  WebSocketServer: jest.fn(() => mockWssInstance),
}))

// ── Mock stateStore ───────────────────────────────────────────────────

const mockStateStore = {
  actions: [] as ActionPayload[],
  requests: [] as { request: NetworkRequestPayload; response?: NetworkResponsePayload }[],
  navState: null as NavStatePayload | null,
  consoleEntries: [] as ConsolePayload[],
  sagaEffects: [] as SagaEffectPayload[],
  analyticsEvents: [] as AnalyticsEventPayload[],
  latestSnapshot: null as SnapshotData | null,
  currentState: null as Record<string, unknown> | null,
  pushAction: jest.fn(),
  pushNetworkRequest: jest.fn(),
  pushNetworkResponse: jest.fn(),
  setNavState: jest.fn(),
  pushConsole: jest.fn(),
  pushSagaEffect: jest.fn(),
  pushAnalyticsEvent: jest.fn(),
  setCurrentState: jest.fn(),
  setSnapshot: jest.fn(),
  clear: jest.fn(),
}

jest.mock('../store/stateStore', () => ({
  stateStore: mockStateStore,
}))

// ── Import module under test (after mocks are in place) ───────────────

import { createWebSocketServer, isAppConnected, queryState, requestSnapshot } from '../ws/server'

// ── Helpers ───────────────────────────────────────────────────────────

function makeAction(index: number): ActionPayload {
  return {
    type: `ACTION_${index}`,
    timestamp: new Date(index).toISOString(),
  }
}

function makeActionWithState(index: number): ActionPayload {
  return {
    type: `ACTION_${index}`,
    timestamp: new Date(index).toISOString(),
    state: { counter: index },
  }
}

function makeNetworkRequest(id: string): NetworkRequestPayload {
  return {
    id,
    method: 'GET',
    url: 'https://example.com',
    headers: {},
    timestamp: new Date().toISOString(),
  }
}

function makeNetworkResponse(id: string, status = 200, duration = 100): NetworkResponsePayload {
  return {
    id,
    status,
    headers: {},
    duration,
    timestamp: new Date().toISOString(),
  }
}

function makeNavState(route = '/home'): NavStatePayload {
  return {
    state: { routes: [{ name: route }] },
    currentRoute: route,
    timestamp: new Date().toISOString(),
  }
}

function makeConsoleEntry(level: ConsolePayload['level'] = 'log'): ConsolePayload {
  return {
    level,
    args: ['test message'],
    timestamp: new Date().toISOString(),
  }
}

function makeSagaEffect(effectType = 'TAKE'): SagaEffectPayload {
  return {
    effectType,
    timestamp: new Date().toISOString(),
  }
}

function makeSnapshot(): SnapshotData {
  return {
    meta: { timestamp: new Date().toISOString(), platform: 'ios' },
    stateKeys: ['auth', 'ui'],
    fullState: { auth: { token: 'abc' }, ui: { theme: 'dark' } },
    mmkv: {
      plain: { keys: ['key1'], data: { key1: 'val1' } },
      encrypted: { keys: [], data: {} },
    },
  }
}

/** Simulate an incoming WebSocket connection to the server */
function simulateConnection(url: string, readyState = WS_OPEN): MockSocket {
  const socket = createMockSocket(readyState)
  wssConnectionHandler!(socket, { url })
  return socket
}

/** Simulate receiving a message on a socket (as the server would see it) */
function simulateMessage(socket: MockSocket, payload: unknown): void {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload)
  socket._emit('message', Buffer.from(raw))
}

// ── Setup ─────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.useFakeTimers()

  // Reset mock call history
  jest.clearAllMocks()

  // Reset mock stateStore data
  mockStateStore.actions = []
  mockStateStore.requests = []
  mockStateStore.navState = null
  mockStateStore.consoleEntries = []
  mockStateStore.sagaEffects = []
  mockStateStore.analyticsEvents = []
  mockStateStore.latestSnapshot = null
  mockStateStore.currentState = null

  // Reset connection handler
  wssConnectionHandler = null

  // Create the WSS (registers the connection handler)
  createWebSocketServer({} as HttpServer)
})

afterEach(() => {
  // Clean up all sockets created during this test so they don't leak
  // into the next test's broadcasts. Fire 'close' to remove from the
  // module's internal dashboardSockets Set and appSocket reference,
  // then mark them as CLOSED so broadcastToDashboards skips them.
  for (const socket of allMockSockets) {
    socket._emit('close')
    socket.readyState = WS_CLOSED
  }
  allMockSockets.length = 0

  jest.useRealTimers()
})

// ── Tests ─────────────────────────────────────────────────────────────

describe('createWebSocketServer', () => {
  it('creates a WebSocketServer and registers a connection handler', () => {
    // createWebSocketServer was called in beforeEach
    expect(mockWssInstance.on).toHaveBeenCalledWith('connection', expect.any(Function))
    expect(wssConnectionHandler).not.toBeNull()
  })

  it('returns a DevLensServer with a wss property', () => {
    const server = createWebSocketServer({} as HttpServer)
    expect(server).toBeDefined()
    expect(server.wss).toBe(mockWssInstance)
  })
})

// ── Bridge (App) Connection ───────────────────────────────────────────

describe('bridge connection (/bridge)', () => {
  it('clears stateStore on new bridge connection', () => {
    simulateConnection('/bridge')
    expect(mockStateStore.clear).toHaveBeenCalledTimes(1)
  })

  it('broadcasts session_start to dashboards when bridge connects', () => {
    const dashboard = simulateConnection('/dashboard')
    dashboard.send.mockClear() // clear the init message

    simulateConnection('/bridge')

    expect(dashboard.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.type).toBe('session_start')
    expect(msg.payload).toHaveProperty('timestamp')
  })

  it('closes previous app socket when a new bridge connects', () => {
    const app1 = simulateConnection('/bridge')
    const app2Socket = createMockSocket(WS_OPEN)

    // Simulate a second bridge connection
    wssConnectionHandler!(app2Socket, { url: '/bridge' })

    expect(app1.close).toHaveBeenCalledTimes(1)
  })

  it('auto-requests snapshot 3s after bridge connect', () => {
    const app = simulateConnection('/bridge')
    expect(app.send).not.toHaveBeenCalled()

    jest.advanceTimersByTime(3000)

    expect(app.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(app.send.mock.calls[0][0])
    expect(msg.type).toBe('snapshot')
  })

  it('does NOT auto-request snapshot if socket closed before 3s', () => {
    const app = simulateConnection('/bridge')
    app.readyState = WS_CLOSED

    jest.advanceTimersByTime(3000)

    expect(app.send).not.toHaveBeenCalled()
  })

  it('does NOT auto-request snapshot if replaced by a new bridge before 3s', () => {
    const app1 = simulateConnection('/bridge')
    // Another bridge connection replaces app1
    simulateConnection('/bridge')

    jest.advanceTimersByTime(3000)

    // app1.send should not have been called (it was replaced)
    // The check inside the setTimeout verifies appSocket === ws
    expect(app1.send).not.toHaveBeenCalled()
  })

  it('broadcasts app_status disconnected when bridge closes', () => {
    const dashboard = simulateConnection('/dashboard')
    const app = simulateConnection('/bridge')

    dashboard.send.mockClear()
    app._emit('close')

    expect(dashboard.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.type).toBe('app_status')
    expect(msg.payload).toEqual({ connected: false })
  })

  it('does not broadcast app_status if a stale bridge socket closes', () => {
    const dashboard = simulateConnection('/dashboard')
    const app1 = simulateConnection('/bridge')
    // Replace with a new bridge
    simulateConnection('/bridge')

    dashboard.send.mockClear()
    // app1 fires close, but it is stale (appSocket !== app1)
    app1._emit('close')

    // Should NOT have broadcast app_status (only session_start from the second connect)
    const calls = dashboard.send.mock.calls.map((c: [string]) => JSON.parse(c[0]))
    expect(calls.find((m: { type: string }) => m.type === 'app_status')).toBeUndefined()
  })
})

// ── handleAppMessage dispatch logic ───────────────────────────────────

describe('handleAppMessage', () => {
  let app: MockSocket
  let dashboard: MockSocket

  beforeEach(() => {
    dashboard = simulateConnection('/dashboard')
    dashboard.send.mockClear()
    app = simulateConnection('/bridge')
    dashboard.send.mockClear() // clear session_start broadcast
  })

  // ── action ──────────────────────────────────────────────────────────

  describe('action message', () => {
    it('calls pushAction and broadcasts to dashboards', () => {
      const action = makeAction(1)
      simulateMessage(app, { type: 'action', payload: action })

      expect(mockStateStore.pushAction).toHaveBeenCalledWith(action)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('action')
      expect(msg.payload).toEqual(action)
    })

    it('does not set current state from action (state comes via full_state)', () => {
      const action = makeActionWithState(1)
      simulateMessage(app, { type: 'action', payload: action })

      expect(mockStateStore.setCurrentState).not.toHaveBeenCalled()
    })
  })

  // ── full_state ──────────────────────────────────────────────────────

  describe('full_state message', () => {
    it('calls setCurrentState and broadcasts', () => {
      const payload = { state: { user: 'Alice' }, timestamp: new Date().toISOString() }
      simulateMessage(app, { type: 'full_state', payload })

      expect(mockStateStore.setCurrentState).toHaveBeenCalledWith(payload.state)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('full_state')
      expect(msg.payload).toEqual(payload)
    })
  })

  // ── network_request ─────────────────────────────────────────────────

  describe('network_request message', () => {
    it('calls pushNetworkRequest and broadcasts', () => {
      const req = makeNetworkRequest('req-1')
      simulateMessage(app, { type: 'network_request', payload: req })

      expect(mockStateStore.pushNetworkRequest).toHaveBeenCalledWith(req)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('network_request')
      expect(msg.payload).toEqual(req)
    })
  })

  // ── network_response ────────────────────────────────────────────────

  describe('network_response message', () => {
    it('calls pushNetworkResponse and broadcasts', () => {
      const res = makeNetworkResponse('req-1', 200, 50)
      simulateMessage(app, { type: 'network_response', payload: res })

      expect(mockStateStore.pushNetworkResponse).toHaveBeenCalledWith(res)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('network_response')
      expect(msg.payload).toEqual(res)
    })
  })

  // ── nav_state ───────────────────────────────────────────────────────

  describe('nav_state message', () => {
    it('calls setNavState and broadcasts', () => {
      const nav = makeNavState('/profile')
      simulateMessage(app, { type: 'nav_state', payload: nav })

      expect(mockStateStore.setNavState).toHaveBeenCalledWith(nav)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('nav_state')
      expect(msg.payload).toEqual(nav)
    })
  })

  // ── console ─────────────────────────────────────────────────────────

  describe('console message', () => {
    it('calls pushConsole and broadcasts', () => {
      const entry = makeConsoleEntry('error')
      simulateMessage(app, { type: 'console', payload: entry })

      expect(mockStateStore.pushConsole).toHaveBeenCalledWith(entry)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('console')
      expect(msg.payload).toEqual(entry)
    })
  })

  // ── analytics ───────────────────────────────────────────────────────

  describe('analytics message', () => {
    it('calls pushAnalyticsEvent and broadcasts', () => {
      const event = { name: 'tap', props: { id: 1 }, timestamp: new Date().toISOString() }
      simulateMessage(app, { type: 'analytics', payload: event })

      expect(mockStateStore.pushAnalyticsEvent).toHaveBeenCalledWith(event)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('analytics')
      expect(msg.payload).toEqual(event)
    })
  })

  // ── saga_effect ─────────────────────────────────────────────────────

  describe('saga_effect message', () => {
    it('calls pushSagaEffect and broadcasts', () => {
      const effect = makeSagaEffect('CALL')
      simulateMessage(app, { type: 'saga_effect', payload: effect })

      expect(mockStateStore.pushSagaEffect).toHaveBeenCalledWith(effect)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('saga_effect')
      expect(msg.payload).toEqual(effect)
    })
  })

  // ── snapshot_result ─────────────────────────────────────────────────

  describe('snapshot_result message', () => {
    it('calls setSnapshot and broadcasts', () => {
      const snapshot = makeSnapshot()
      simulateMessage(app, { type: 'snapshot_result', payload: snapshot })

      expect(mockStateStore.setSnapshot).toHaveBeenCalledWith(snapshot)
      expect(dashboard.send).toHaveBeenCalledTimes(1)

      const msg = JSON.parse(dashboard.send.mock.calls[0][0])
      expect(msg.type).toBe('snapshot_result')
      expect(msg.payload).toEqual(snapshot)
    })

    it('resolves a pending requestSnapshot promise', async () => {
      const snapshot = makeSnapshot()
      const promise = requestSnapshot()

      // Simulate the app responding with snapshot_result
      simulateMessage(app, { type: 'snapshot_result', payload: snapshot })

      await expect(promise).resolves.toEqual(snapshot)
    })
  })

  // ── query_state_result ──────────────────────────────────────────────

  describe('query_state_result message', () => {
    it('resolves a pending queryState promise', async () => {
      const queryPromise = queryState('user.email')

      // Extract the requestId from what was sent to the app
      expect(app.send).toHaveBeenCalled()
      const sentCalls = app.send.mock.calls.map((c: [string]) => JSON.parse(c[0]))
      const queryMsg = sentCalls.find((m: { type: string }) => m.type === 'query_state')
      expect(queryMsg).toBeDefined()
      const { requestId } = queryMsg

      // Simulate app responding
      simulateMessage(app, {
        type: 'query_state_result',
        payload: { requestId, value: 'alice@example.com' },
      })

      await expect(queryPromise).resolves.toBe('alice@example.com')
    })

    it('ignores query_state_result with unknown requestId', () => {
      // No pending query — should not throw
      simulateMessage(app, {
        type: 'query_state_result',
        payload: { requestId: 'unknown_id', value: 42 },
      })
      // No error thrown; just silently ignored
    })
  })

  // ── malformed JSON ──────────────────────────────────────────────────

  describe('malformed messages', () => {
    it('ignores malformed JSON gracefully', () => {
      expect(() => {
        simulateMessage(app, 'this is not valid json {{{')
      }).not.toThrow()

      // Nothing should have been stored or broadcast
      expect(mockStateStore.pushAction).not.toHaveBeenCalled()
      expect(dashboard.send).not.toHaveBeenCalled()
    })

    it('ignores messages with unknown type', () => {
      simulateMessage(app, { type: 'unknown_message_type', payload: {} })

      expect(mockStateStore.pushAction).not.toHaveBeenCalled()
      expect(mockStateStore.pushNetworkRequest).not.toHaveBeenCalled()
      expect(mockStateStore.pushConsole).not.toHaveBeenCalled()
      expect(dashboard.send).not.toHaveBeenCalled()
    })
  })
})

// ── Dashboard Connection ──────────────────────────────────────────────

describe('dashboard connection', () => {
  it('sends init message with full state history on connect', () => {
    const action = makeAction(1)
    const req = makeNetworkRequest('req-1')
    const nav = makeNavState('/home')
    const console1 = makeConsoleEntry()
    const snapshot = makeSnapshot()
    const state = { user: 'Alice' }
    const analyticsEvent = { name: 'tap', timestamp: new Date().toISOString() }

    mockStateStore.actions = [action]
    mockStateStore.requests = [{ request: req }]
    mockStateStore.navState = nav
    mockStateStore.consoleEntries = [console1]
    mockStateStore.currentState = state
    mockStateStore.latestSnapshot = snapshot
    mockStateStore.analyticsEvents = [analyticsEvent]

    const dashboard = simulateConnection('/dashboard')

    expect(dashboard.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(dashboard.send.mock.calls[0][0])

    expect(msg.type).toBe('init')
    expect(msg.payload.actions).toEqual([action])
    expect(msg.payload.requests).toEqual([{ request: req }])
    expect(msg.payload.navState).toEqual(nav)
    expect(msg.payload.consoleEntries).toEqual([console1])
    expect(msg.payload.currentState).toEqual(state)
    expect(msg.payload.snapshot).toEqual(snapshot)
    expect(msg.payload.analyticsEvents).toEqual([analyticsEvent])
  })

  it('init message includes appConnected=true when bridge is connected', () => {
    simulateConnection('/bridge')
    const dashboard = simulateConnection('/dashboard')

    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.payload.appConnected).toBe(true)
  })

  it('init message includes appConnected=false when no bridge is connected', () => {
    const dashboard = simulateConnection('/dashboard')

    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.payload.appConnected).toBe(false)
  })

  it('init message has empty arrays and null for fresh state', () => {
    const dashboard = simulateConnection('/dashboard')

    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.payload.actions).toEqual([])
    expect(msg.payload.requests).toEqual([])
    expect(msg.payload.navState).toBeNull()
    expect(msg.payload.consoleEntries).toEqual([])
    expect(msg.payload.currentState).toBeNull()
    expect(msg.payload.snapshot).toBeNull()
    expect(msg.payload.analyticsEvents).toEqual([])
  })

  it('removes dashboard socket from set on close', () => {
    const dashboard1 = simulateConnection('/dashboard')
    const dashboard2 = simulateConnection('/dashboard')
    dashboard1.send.mockClear()
    dashboard2.send.mockClear()

    // Close dashboard1
    dashboard1._emit('close')

    // Connect a bridge and send a message — should only reach dashboard2
    const app = simulateConnection('/bridge')

    // dashboard2 should have received session_start
    expect(dashboard2.send).toHaveBeenCalled()
    // dashboard1 should NOT have received it (was removed from the set)
    // Since the broadcast checks readyState, let's also mark it closed
    dashboard1.readyState = WS_CLOSED

    dashboard1.send.mockClear()
    dashboard2.send.mockClear()

    simulateMessage(app, { type: 'action', payload: makeAction(1) })
    // Only dashboard2 should receive the broadcast
    expect(dashboard2.send).toHaveBeenCalledTimes(1)
  })

  it('dashboard can forward request_snapshot to the app', () => {
    const app = simulateConnection('/bridge')
    const dashboard = simulateConnection('/dashboard')
    app.send.mockClear()

    simulateMessage(dashboard, { type: 'request_snapshot' })

    expect(app.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(app.send.mock.calls[0][0])
    expect(msg.type).toBe('snapshot')
  })

  it('dashboard request_snapshot is ignored when no app is connected', () => {
    const dashboard = simulateConnection('/dashboard')
    // No bridge connected

    expect(() => {
      simulateMessage(dashboard, { type: 'request_snapshot' })
    }).not.toThrow()
  })

  it('dashboard ignores malformed messages gracefully', () => {
    const dashboard = simulateConnection('/dashboard')

    expect(() => {
      simulateMessage(dashboard, 'not json')
    }).not.toThrow()
  })
})

// ── Broadcast logic ───────────────────────────────────────────────────

describe('broadcastToDashboards', () => {
  it('sends to all connected dashboards', () => {
    const d1 = simulateConnection('/dashboard')
    const d2 = simulateConnection('/dashboard')
    const d3 = simulateConnection('/dashboard')
    d1.send.mockClear()
    d2.send.mockClear()
    d3.send.mockClear()

    const app = simulateConnection('/bridge')

    // session_start should have been broadcast to all 3
    expect(d1.send).toHaveBeenCalledTimes(1)
    expect(d2.send).toHaveBeenCalledTimes(1)
    expect(d3.send).toHaveBeenCalledTimes(1)
  })

  it('does not send to dashboard sockets that are not OPEN', () => {
    const d1 = simulateConnection('/dashboard')
    const d2 = simulateConnection('/dashboard')
    d1.send.mockClear()
    d2.send.mockClear()

    // Mark d1 as closed
    d1.readyState = WS_CLOSED

    const app = simulateConnection('/bridge')

    expect(d1.send).not.toHaveBeenCalled()
    expect(d2.send).toHaveBeenCalled()
  })

  it('never sends messages back to the app socket', () => {
    const app = simulateConnection('/bridge')
    app.send.mockClear()

    // The app sends an action
    simulateMessage(app, { type: 'action', payload: makeAction(1) })

    // Auto-snapshot send doesn't fire yet (only after 3s)
    // The broadcast should not have sent to the app
    expect(app.send).not.toHaveBeenCalled()
  })
})

// ── requestSnapshot (MCP API) ─────────────────────────────────────────

describe('requestSnapshot', () => {
  it('rejects when no app is connected', async () => {
    // No bridge connected
    await expect(requestSnapshot()).rejects.toThrow('App not connected')
  })

  it('rejects when app socket is not OPEN', async () => {
    const app = simulateConnection('/bridge')
    app.readyState = WS_CLOSED

    await expect(requestSnapshot()).rejects.toThrow('App not connected')
  })

  it('sends snapshot request to the app', () => {
    const app = simulateConnection('/bridge')
    app.send.mockClear()

    requestSnapshot().catch(() => {}) // don't let unhandled rejection fail test

    expect(app.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(app.send.mock.calls[0][0])
    expect(msg.type).toBe('snapshot')
  })

  it('resolves when snapshot_result arrives', async () => {
    const app = simulateConnection('/bridge')
    const snapshot = makeSnapshot()

    const promise = requestSnapshot()

    // App responds
    simulateMessage(app, { type: 'snapshot_result', payload: snapshot })

    await expect(promise).resolves.toEqual(snapshot)
  })

  it('rejects after 15s timeout', async () => {
    const app = simulateConnection('/bridge')

    const promise = requestSnapshot()

    // Advance timers past the 15s timeout
    jest.advanceTimersByTime(15_000)

    await expect(promise).rejects.toThrow('timed out')
  })

  it('does not reject if snapshot arrives before timeout', async () => {
    const app = simulateConnection('/bridge')
    const snapshot = makeSnapshot()

    const promise = requestSnapshot()

    // Advance some time, but not past the timeout
    jest.advanceTimersByTime(5_000)

    // App responds before timeout
    simulateMessage(app, { type: 'snapshot_result', payload: snapshot })

    await expect(promise).resolves.toEqual(snapshot)

    // Advancing the rest of the timeout should not cause issues
    jest.advanceTimersByTime(10_000)
  })

  it('last requestSnapshot wins when called multiple times', async () => {
    const app = simulateConnection('/bridge')
    const snapshot2 = makeSnapshot()
    snapshot2.meta.platform = 'android'

    const promise1 = requestSnapshot()
    const promise2 = requestSnapshot()

    // promise1 is immediately rejected when promise2 supersedes it
    await expect(promise1).rejects.toThrow('Superseded by new snapshot request')

    // Sending snapshot_result will resolve promise2
    simulateMessage(app, { type: 'snapshot_result', payload: snapshot2 })

    await expect(promise2).resolves.toEqual(snapshot2)
  })
})

// ── queryState (MCP API) ──────────────────────────────────────────────

describe('queryState', () => {
  it('rejects when no app is connected', async () => {
    await expect(queryState('user.name')).rejects.toThrow('App not connected')
  })

  it('rejects when app socket is not OPEN', async () => {
    const app = simulateConnection('/bridge')
    app.readyState = WS_CLOSED

    await expect(queryState('some.path')).rejects.toThrow('App not connected')
  })

  it('sends query_state message with path and requestId to the app', () => {
    const app = simulateConnection('/bridge')
    app.send.mockClear()

    queryState('user.email').catch(() => {}) // prevent unhandled rejection

    expect(app.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(app.send.mock.calls[0][0])
    expect(msg.type).toBe('query_state')
    expect(msg.path).toBe('user.email')
    expect(msg.requestId).toBeDefined()
    expect(typeof msg.requestId).toBe('string')
    expect(msg.requestId.startsWith('qs_')).toBe(true)
  })

  it('resolves when query_state_result arrives with matching requestId', async () => {
    const app = simulateConnection('/bridge')

    const promise = queryState('user.email')

    // Extract requestId
    const sentMsg = JSON.parse(app.send.mock.calls[app.send.mock.calls.length - 1][0])
    const { requestId } = sentMsg

    simulateMessage(app, {
      type: 'query_state_result',
      payload: { requestId, value: 'alice@example.com' },
    })

    await expect(promise).resolves.toBe('alice@example.com')
  })

  it('resolves with complex values (objects, arrays, null)', async () => {
    const app = simulateConnection('/bridge')

    const promise = queryState('user')

    const sentMsg = JSON.parse(app.send.mock.calls[app.send.mock.calls.length - 1][0])
    const { requestId } = sentMsg

    const complexValue = { name: 'Alice', friends: ['Bob'], metadata: null }
    simulateMessage(app, {
      type: 'query_state_result',
      payload: { requestId, value: complexValue },
    })

    await expect(promise).resolves.toEqual(complexValue)
  })

  it('rejects after 5s timeout', async () => {
    const app = simulateConnection('/bridge')

    const promise = queryState('some.path')

    jest.advanceTimersByTime(5_000)

    await expect(promise).rejects.toThrow('timed out')
  })

  it('does not reject if result arrives before timeout', async () => {
    const app = simulateConnection('/bridge')

    const promise = queryState('fast.path')

    const sentMsg = JSON.parse(app.send.mock.calls[app.send.mock.calls.length - 1][0])
    const { requestId } = sentMsg

    jest.advanceTimersByTime(2_000)

    simulateMessage(app, {
      type: 'query_state_result',
      payload: { requestId, value: 'fast' },
    })

    await expect(promise).resolves.toBe('fast')

    // Advancing more time should not cause issues
    jest.advanceTimersByTime(5_000)
  })

  it('supports multiple concurrent queries with different requestIds', async () => {
    const app = simulateConnection('/bridge')

    const promise1 = queryState('path.one')
    const promise2 = queryState('path.two')

    // Extract both requestIds
    const calls = app.send.mock.calls.map((c: [string]) => JSON.parse(c[0]))
    const queryMsgs = calls.filter((m: { type: string }) => m.type === 'query_state')
    expect(queryMsgs).toHaveLength(2)

    const id1 = queryMsgs[0].requestId
    const id2 = queryMsgs[1].requestId
    expect(id1).not.toBe(id2)

    // Respond in reverse order
    simulateMessage(app, {
      type: 'query_state_result',
      payload: { requestId: id2, value: 'two' },
    })
    simulateMessage(app, {
      type: 'query_state_result',
      payload: { requestId: id1, value: 'one' },
    })

    await expect(promise1).resolves.toBe('one')
    await expect(promise2).resolves.toBe('two')
  })

  it('one query timing out does not affect another', async () => {
    const app = simulateConnection('/bridge')

    const promise1 = queryState('slow.path')
    const promise2 = queryState('fast.path')

    const calls = app.send.mock.calls.map((c: [string]) => JSON.parse(c[0]))
    const queryMsgs = calls.filter((m: { type: string }) => m.type === 'query_state')
    const id2 = queryMsgs[1].requestId

    // Resolve promise2 quickly
    simulateMessage(app, {
      type: 'query_state_result',
      payload: { requestId: id2, value: 'resolved' },
    })

    await expect(promise2).resolves.toBe('resolved')

    // Let promise1 time out
    jest.advanceTimersByTime(5_000)
    await expect(promise1).rejects.toThrow('timed out')
  })
})

// ── isAppConnected ────────────────────────────────────────────────────

describe('isAppConnected', () => {
  it('returns false when no bridge is connected', () => {
    expect(isAppConnected()).toBe(false)
  })

  it('returns true when bridge is connected and OPEN', () => {
    simulateConnection('/bridge')
    expect(isAppConnected()).toBe(true)
  })

  it('returns false when bridge socket is closed', () => {
    const app = simulateConnection('/bridge')
    app.readyState = WS_CLOSED
    expect(isAppConnected()).toBe(false)
  })

  it('returns false after bridge disconnects', () => {
    const app = simulateConnection('/bridge')
    expect(isAppConnected()).toBe(true)

    app._emit('close')
    expect(isAppConnected()).toBe(false)
  })
})

// ── Integration: end-to-end data flow scenarios ───────────────────────

describe('integration scenarios', () => {
  it('full action lifecycle: app sends action → store updated → dashboard notified', () => {
    const dashboard = simulateConnection('/dashboard')
    dashboard.send.mockClear()

    const app = simulateConnection('/bridge')
    dashboard.send.mockClear() // clear session_start

    const action: ActionPayload = {
      type: 'USER_LOGIN',
      payload: { userId: 42 },
      timestamp: '2024-01-01T00:00:00.000Z',
      stateDiff: {
        added: {},
        removed: {},
        changed: { auth: { before: null, after: { userId: 42 } } },
      },
      state: { auth: { userId: 42 } },
    }

    simulateMessage(app, { type: 'action', payload: action })

    // Store was updated (state not extracted from actions — comes via full_state)
    expect(mockStateStore.pushAction).toHaveBeenCalledWith(action)
    expect(mockStateStore.setCurrentState).not.toHaveBeenCalled()

    // Dashboard was notified
    expect(dashboard.send).toHaveBeenCalledTimes(1)
    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.type).toBe('action')
    expect(msg.payload.type).toBe('USER_LOGIN')
  })

  it('network request/response pair flows through correctly', () => {
    const dashboard = simulateConnection('/dashboard')
    dashboard.send.mockClear()

    const app = simulateConnection('/bridge')
    dashboard.send.mockClear()

    const req = makeNetworkRequest('req-42')
    simulateMessage(app, { type: 'network_request', payload: req })

    expect(mockStateStore.pushNetworkRequest).toHaveBeenCalledWith(req)
    expect(dashboard.send).toHaveBeenCalledTimes(1)

    dashboard.send.mockClear()

    const res = makeNetworkResponse('req-42', 201, 350)
    simulateMessage(app, { type: 'network_response', payload: res })

    expect(mockStateStore.pushNetworkResponse).toHaveBeenCalledWith(res)
    expect(dashboard.send).toHaveBeenCalledTimes(1)

    const msg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(msg.type).toBe('network_response')
    expect(msg.payload.status).toBe(201)
  })

  it('multiple dashboards all receive broadcasts', () => {
    const d1 = simulateConnection('/dashboard')
    const d2 = simulateConnection('/dashboard')
    const d3 = simulateConnection('/dashboard')
    d1.send.mockClear()
    d2.send.mockClear()
    d3.send.mockClear()

    const app = simulateConnection('/bridge')
    d1.send.mockClear()
    d2.send.mockClear()
    d3.send.mockClear()

    simulateMessage(app, { type: 'console', payload: makeConsoleEntry('warn') })

    expect(d1.send).toHaveBeenCalledTimes(1)
    expect(d2.send).toHaveBeenCalledTimes(1)
    expect(d3.send).toHaveBeenCalledTimes(1)

    // All received the same message
    const msg1 = JSON.parse(d1.send.mock.calls[0][0])
    const msg2 = JSON.parse(d2.send.mock.calls[0][0])
    const msg3 = JSON.parse(d3.send.mock.calls[0][0])
    expect(msg1).toEqual(msg2)
    expect(msg2).toEqual(msg3)
    expect(msg1.type).toBe('console')
  })

  it('rapid sequence of different message types all dispatch correctly', () => {
    const dashboard = simulateConnection('/dashboard')
    dashboard.send.mockClear()

    const app = simulateConnection('/bridge')
    dashboard.send.mockClear()

    simulateMessage(app, { type: 'action', payload: makeAction(1) })
    simulateMessage(app, {
      type: 'full_state',
      payload: { state: { v: 1 }, timestamp: new Date().toISOString() },
    })
    simulateMessage(app, { type: 'network_request', payload: makeNetworkRequest('r1') })
    simulateMessage(app, { type: 'network_response', payload: makeNetworkResponse('r1') })
    simulateMessage(app, { type: 'nav_state', payload: makeNavState('/settings') })
    simulateMessage(app, { type: 'console', payload: makeConsoleEntry('debug') })
    simulateMessage(app, { type: 'saga_effect', payload: makeSagaEffect('PUT') })

    // 7 messages → 7 broadcasts
    expect(dashboard.send).toHaveBeenCalledTimes(7)

    // Verify each type was dispatched to the correct store method
    expect(mockStateStore.pushAction).toHaveBeenCalledTimes(1)
    expect(mockStateStore.setCurrentState).toHaveBeenCalledTimes(1) // from full_state
    expect(mockStateStore.pushNetworkRequest).toHaveBeenCalledTimes(1)
    expect(mockStateStore.pushNetworkResponse).toHaveBeenCalledTimes(1)
    expect(mockStateStore.setNavState).toHaveBeenCalledTimes(1)
    expect(mockStateStore.pushConsole).toHaveBeenCalledTimes(1)
    expect(mockStateStore.pushSagaEffect).toHaveBeenCalledTimes(1)
  })

  it('new dashboard connects mid-session and gets full init, then receives subsequent broadcasts', () => {
    const app = simulateConnection('/bridge')

    // Populate some state before the dashboard connects
    mockStateStore.actions = [makeAction(1), makeAction(2)]
    mockStateStore.currentState = { count: 2 }
    mockStateStore.navState = makeNavState('/home')

    const dashboard = simulateConnection('/dashboard')

    // Should receive init with current state
    expect(dashboard.send).toHaveBeenCalledTimes(1)
    const initMsg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(initMsg.type).toBe('init')
    expect(initMsg.payload.actions).toHaveLength(2)
    expect(initMsg.payload.currentState).toEqual({ count: 2 })
    expect(initMsg.payload.appConnected).toBe(true)

    dashboard.send.mockClear()

    // Subsequent message should also be received
    simulateMessage(app, { type: 'action', payload: makeAction(3) })
    expect(dashboard.send).toHaveBeenCalledTimes(1)
    const actionMsg = JSON.parse(dashboard.send.mock.calls[0][0])
    expect(actionMsg.type).toBe('action')
    expect(actionMsg.payload.type).toBe('ACTION_3')
  })
})

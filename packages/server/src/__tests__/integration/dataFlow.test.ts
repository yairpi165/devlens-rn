/**
 * Integration tests: Core end-to-end data flow.
 *
 * Verifies that data sent by the bridge (simulating the RN app)
 * arrives at the dashboard and REST API with exact field preservation.
 *
 * Uses REAL servers and REAL WebSocket connections — no mocks.
 */

import { stateStore } from '../../store/stateStore'

import {
  makeAction,
  makeAnalyticsEvent,
  makeConsole,
  makeFullState,
  makeNavState,
  makeNetworkRequest,
  makeNetworkResponse,
  resetFactoryCounters,
} from './helpers/messageFactories'
import { startTestServer, type TestServer } from './helpers/serverLifecycle'
import { TestBridgeClient, TestDashboardClient } from './helpers/wsClient'

jest.setTimeout(10_000)

let server: TestServer
let bridge: TestBridgeClient
let dashboard: TestDashboardClient

beforeEach(async () => {
  resetFactoryCounters()
  server = await startTestServer()
  bridge = await TestBridgeClient.connect(server.port)
  dashboard = await TestDashboardClient.connect(server.port)
})

afterEach(async () => {
  await bridge?.close()
  await dashboard?.close()
  await server?.close()
})

// ── Helpers ──────────────────────────────────────────────────────────────

function tick(ms = 150): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

function dashboardMessages(type: string) {
  return dashboard.received.filter((m) => m.type === type)
}

async function apiGet<T = unknown>(path: string): Promise<T> {
  const res = await fetch(`http://localhost:${server.port}${path}`)
  return res.json() as Promise<T>
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('dataFlow: Redux actions', () => {
  it('bridge sends action -> dashboard receives exact same payload', async () => {
    const actionMsg = makeAction('USER_LOGIN', {
      payload: { email: 'test@example.com', userId: 42 },
      state: { auth: { loggedIn: true, email: 'test@example.com' } },
      stateDiff: {
        added: {},
        removed: {},
        changed: {
          auth: {
            before: { loggedIn: false },
            after: { loggedIn: true, email: 'test@example.com' },
          },
        },
      },
    })

    bridge.send(actionMsg)
    await tick()

    const actions = dashboardMessages('action')
    expect(actions).toHaveLength(1)

    const payload = actions[0].payload as typeof actionMsg.payload
    expect(payload.type).toBe('USER_LOGIN')
    expect(payload.payload).toEqual({ email: 'test@example.com', userId: 42 })
    expect(payload.state).toEqual({ auth: { loggedIn: true, email: 'test@example.com' } })
    expect(payload.stateDiff).toEqual(actionMsg.payload.stateDiff)
    expect(payload.timestamp).toBe(actionMsg.payload.timestamp)
  })

  it('multiple actions arrive in order', async () => {
    bridge.send(makeAction('FIRST', { payload: { seq: 1 } }))
    bridge.send(makeAction('SECOND', { payload: { seq: 2 } }))
    bridge.send(makeAction('THIRD', { payload: { seq: 3 } }))

    await tick(300)

    const actions = dashboardMessages('action')
    expect(actions).toHaveLength(3)
    expect(actions.map((m) => (m.payload as { type: string }).type)).toEqual([
      'FIRST',
      'SECOND',
      'THIRD',
    ])
  })
})

describe('dataFlow: full_state', () => {
  it('bridge sends full_state -> dashboard receives it with correct state', async () => {
    const stateData = {
      auth: { token: 'abc', user: { id: 1, name: 'Alice' } },
      ui: { theme: 'dark', sidebarOpen: false },
      counter: 42,
    }

    bridge.send(makeFullState(stateData))
    await tick()

    const msgs = dashboardMessages('full_state')
    expect(msgs).toHaveLength(1)
    const payload = msgs[0].payload as { state: typeof stateData }
    expect(payload.state).toEqual(stateData)
  })

  it('full_state updates currentState in stateStore', async () => {
    const stateData = { users: { count: 5 }, settings: { lang: 'en' } }
    bridge.send(makeFullState(stateData))
    await tick()

    expect(stateStore.currentState).toEqual(stateData)
  })
})

describe('dataFlow: network request + response', () => {
  it('paired request and response arrive with all fields preserved', async () => {
    const id = 'net-req-1'
    const reqMsg = makeNetworkRequest(id, 'POST', 'https://api.example.com/users')
    const resMsg = makeNetworkResponse(id, 201, 350)

    bridge.send(reqMsg)
    await tick()

    const reqs = dashboardMessages('network_request')
    expect(reqs).toHaveLength(1)
    expect((reqs[0].payload as { id: string; method: string }).id).toBe(id)
    expect((reqs[0].payload as { method: string }).method).toBe('POST')

    bridge.send(resMsg)
    await tick()

    const ress = dashboardMessages('network_response')
    expect(ress).toHaveLength(1)
    expect((ress[0].payload as { id: string; status: number }).id).toBe(id)
    expect((ress[0].payload as { status: number }).status).toBe(201)
    expect((ress[0].payload as { duration: number }).duration).toBe(350)
  })

  it('response is paired with request in stateStore by ID', async () => {
    const id = 'pair-test-1'
    bridge.send(makeNetworkRequest(id, 'GET', 'https://api.example.com/data'))
    await tick()
    bridge.send(makeNetworkResponse(id, 200, 120))
    await tick()

    const entry = stateStore.requests.find((e) => e.request.id === id)
    expect(entry).toBeDefined()
    expect(entry!.request.method).toBe('GET')
    expect(entry!.response).toBeDefined()
    expect(entry!.response!.status).toBe(200)
    expect(entry!.response!.duration).toBe(120)
  })
})

describe('dataFlow: navigation', () => {
  it('nav_state arrives with currentRoute, state tree, and action type', async () => {
    const navTree = {
      index: 1,
      routes: [
        { name: 'Home', key: 'home-1' },
        { name: 'Profile', key: 'profile-2' },
      ],
    }
    const msg = makeNavState('Profile', navTree, 'Push')

    bridge.send(msg)
    await tick()

    const msgs = dashboardMessages('nav_state')
    expect(msgs).toHaveLength(1)
    const payload = msgs[0].payload as {
      currentRoute: string
      state: unknown
      action: string
    }
    expect(payload.currentRoute).toBe('Profile')
    expect(payload.state).toEqual(navTree)
    expect(payload.action).toBe('Push')
  })

  it('nav_state is stored in stateStore', async () => {
    bridge.send(makeNavState('SettingsScreen'))
    await tick()

    expect(stateStore.navState).toBeDefined()
    expect(stateStore.navState!.currentRoute).toBe('SettingsScreen')
  })
})

describe('dataFlow: console', () => {
  it('console entry preserves level, args array, and timestamp', async () => {
    const msg = makeConsole('warn', ['Something went wrong', { code: 404 }])

    bridge.send(msg)
    await tick()

    const msgs = dashboardMessages('console')
    expect(msgs).toHaveLength(1)
    const payload = msgs[0].payload as { level: string; args: unknown[] }
    expect(payload.level).toBe('warn')
    expect(payload.args).toEqual(['Something went wrong', { code: 404 }])
  })

  it('multiple console levels are preserved', async () => {
    const levels = ['log', 'warn', 'error', 'info', 'debug'] as const
    for (const level of levels) {
      bridge.send(makeConsole(level, [`${level} message`]))
    }

    await tick(300)

    const msgs = dashboardMessages('console')
    expect(msgs).toHaveLength(5)
    expect(msgs.map((m) => (m.payload as { level: string }).level)).toEqual([...levels])
  })
})

describe('dataFlow: REST API', () => {
  it('GET /api/actions returns correct data', async () => {
    bridge.send(makeAction('ACTION_A', { payload: { value: 'a' } }))
    bridge.send(makeAction('ACTION_B', { payload: { value: 'b' } }))
    await tick(300)

    const actions = await apiGet<Array<{ type: string }>>('/api/actions?limit=50')
    expect(actions).toHaveLength(2)
    expect(actions[0].type).toBe('ACTION_A')
    expect(actions[1].type).toBe('ACTION_B')
  })

  it('GET /api/requests returns correct network data', async () => {
    const id = 'rest-net-1'
    bridge.send(makeNetworkRequest(id, 'DELETE', 'https://api.example.com/item/5'))
    bridge.send(makeNetworkResponse(id, 204, 80))
    await tick(300)

    const requests =
      await apiGet<
        Array<{ request: { id: string; method: string }; response?: { status: number } }>
      >('/api/requests?limit=50')
    expect(requests).toHaveLength(1)
    expect(requests[0].request.method).toBe('DELETE')
    expect(requests[0].response!.status).toBe(204)
  })

  it('GET /api/nav returns correct navigation state', async () => {
    bridge.send(makeNavState('CheckoutScreen'))
    await tick()

    const nav = await apiGet<{ currentRoute: string }>('/api/nav')
    expect(nav.currentRoute).toBe('CheckoutScreen')
  })

  it('GET /api/console returns correct console entries', async () => {
    bridge.send(makeConsole('error', ['Fatal error', 42]))
    bridge.send(makeConsole('log', ['Normal log']))
    await tick(300)

    const entries =
      await apiGet<Array<{ level: string; args: unknown[] }>>('/api/console?limit=100')
    expect(entries).toHaveLength(2)
    expect(entries[0].level).toBe('error')
    expect(entries[0].args).toEqual(['Fatal error', 42])
  })
})

describe('dataFlow: data accuracy', () => {
  it('complex data types survive the full pipeline', async () => {
    const complexState = {
      count: 0,
      negativeFloat: -3.14159,
      largeNumber: 9007199254740991,
      isActive: true,
      isDisabled: false,
      maybeNull: null,
      tags: ['alpha', 'beta', 'gamma'],
      emptyArray: [] as unknown[],
      nested: {
        deep: {
          value: 'found it',
          list: [1, 'two', true, null, { inner: 'obj' }],
        },
      },
      unicode: '\u00e9\u00e0\u00fc\u00f1\u2764\ufe0f\ud83d\ude80',
      emptyString: '',
      emptyObject: {},
    }

    bridge.send(makeAction('COMPLEX_DATA', { payload: complexState, state: complexState }))
    await tick()

    const actions = dashboardMessages('action')
    const payload = actions[0].payload as {
      payload: typeof complexState
      state: typeof complexState
    }
    expect(payload.payload).toEqual(complexState)
    expect(payload.state).toEqual(complexState)

    // Also verify via REST API
    const apiActions = await apiGet<Array<{ payload: typeof complexState }>>('/api/actions')
    expect(apiActions[0].payload).toEqual(complexState)
  })

  it('stateDiff before/after values preserved exactly', async () => {
    const diff = {
      added: { newFeature: { enabled: true, version: 2 } },
      removed: { oldFeature: { deprecated: true } },
      changed: {
        counter: { before: 10, after: 11 },
        status: { before: 'idle', after: 'loading' },
      },
    }

    bridge.send(makeAction('STATE_CHANGE', { stateDiff: diff }))
    await tick()

    const actions = dashboardMessages('action')
    const payload = actions[0].payload as { stateDiff: typeof diff }
    expect(payload.stateDiff).toEqual(diff)
    expect(payload.stateDiff.changed.counter.before).toBe(10)
    expect(payload.stateDiff.changed.counter.after).toBe(11)
  })

  it('network request body with special characters survives', async () => {
    const body = {
      message: 'Hello\nWorld\t!',
      emoji: '\ud83c\udf1f',
      html: '<script>alert("xss")</script>',
    }

    bridge.send({
      type: 'network_request',
      payload: {
        id: 'special-1',
        method: 'POST',
        url: 'https://api.example.com/submit',
        headers: { 'Content-Type': 'application/json' },
        body,
        timestamp: new Date().toISOString(),
      },
    })
    await tick()

    const msgs = dashboardMessages('network_request')
    expect((msgs[0].payload as { body: typeof body }).body).toEqual(body)
  })
})

describe('dataFlow: analytics', () => {
  it('bridge sends analytics -> dashboard receives exact same payload', async () => {
    const msg = makeAnalyticsEvent({
      name: 'button_tapped',
      props: { screen: 'HomeScreen', buttonId: 'cta_primary' },
    })

    bridge.send(msg)
    await tick()

    const analytics = dashboardMessages('analytics')
    expect(analytics).toHaveLength(1)

    const payload = analytics[0].payload as typeof msg.payload
    expect(payload.name).toBe('button_tapped')
    expect(payload.props).toEqual({ screen: 'HomeScreen', buttonId: 'cta_primary' })
    expect(payload.timestamp).toBe(msg.payload.timestamp)
  })
})

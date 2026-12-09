import { stateStore } from '../store/stateStore'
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

// ── Helpers ────────────────────────────────────────────────────────────

function makeAction(index: number): ActionPayload {
  return {
    type: `ACTION_${index}`,
    timestamp: new Date(index).toISOString(),
  }
}

function makeNetworkRequest(id: string, url = 'https://example.com'): NetworkRequestPayload {
  return {
    id,
    method: 'GET',
    url,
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

function makeNavState(route = '/home'): NavStatePayload {
  return {
    state: { routes: [{ name: route }] },
    currentRoute: route,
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

// ── Tests ──────────────────────────────────────────────────────────────

beforeEach(() => {
  stateStore.clear()
})

describe('stateStore', () => {
  // ── pushAction ─────────────────────────────────────────────────────

  describe('pushAction', () => {
    it('stores a single action', () => {
      const action = makeAction(1)
      stateStore.pushAction(action)
      expect(stateStore.actions).toHaveLength(1)
      expect(stateStore.actions[0]).toBe(action)
    })

    it('preserves insertion order', () => {
      for (let i = 0; i < 5; i++) {
        stateStore.pushAction(makeAction(i))
      }
      expect(stateStore.actions.map((a) => a.type)).toEqual([
        'ACTION_0',
        'ACTION_1',
        'ACTION_2',
        'ACTION_3',
        'ACTION_4',
      ])
    })

    it('caps at 500 entries, dropping the oldest on overflow', () => {
      for (let i = 0; i < 501; i++) {
        stateStore.pushAction(makeAction(i))
      }
      expect(stateStore.actions).toHaveLength(500)
      // Oldest (index 0) was shifted out; first remaining is index 1
      expect(stateStore.actions[0].type).toBe('ACTION_1')
      expect(stateStore.actions[499].type).toBe('ACTION_500')
    })

    it('continuously maintains the 500 cap across multiple overflows', () => {
      for (let i = 0; i < 600; i++) {
        stateStore.pushAction(makeAction(i))
      }
      expect(stateStore.actions).toHaveLength(500)
      expect(stateStore.actions[0].type).toBe('ACTION_100')
      expect(stateStore.actions[499].type).toBe('ACTION_599')
    })

    it('stores the full action payload including stateDiff and state', () => {
      const action: ActionPayload = {
        type: 'SET_USER',
        payload: { name: 'Alice' },
        timestamp: new Date().toISOString(),
        stateDiff: {
          added: { user: { name: 'Alice' } },
          removed: {},
          changed: {},
        },
        state: { user: { name: 'Alice' } },
      }
      stateStore.pushAction(action)
      expect(stateStore.actions[0]).toBe(action)
      expect(stateStore.actions[0].stateDiff?.added).toEqual({ user: { name: 'Alice' } })
    })
  })

  // ── pushNetworkRequest ─────────────────────────────────────────────

  describe('pushNetworkRequest', () => {
    it('stores a request wrapped in a NetworkEntry', () => {
      const req = makeNetworkRequest('req-1')
      stateStore.pushNetworkRequest(req)

      expect(stateStore.requests).toHaveLength(1)
      expect(stateStore.requests[0].request).toBe(req)
      expect(stateStore.requests[0].response).toBeUndefined()
    })

    it('caps at 200 entries, dropping the oldest on overflow', () => {
      for (let i = 0; i < 201; i++) {
        stateStore.pushNetworkRequest(makeNetworkRequest(`req-${i}`))
      }
      expect(stateStore.requests).toHaveLength(200)
      expect(stateStore.requests[0].request.id).toBe('req-1')
      expect(stateStore.requests[199].request.id).toBe('req-200')
    })

    it('stores request metadata correctly', () => {
      const req: NetworkRequestPayload = {
        id: 'req-full',
        method: 'POST',
        url: 'https://api.example.com/users',
        headers: { 'Content-Type': 'application/json' },
        body: { name: 'Alice' },
        timestamp: '2024-01-01T00:00:00.000Z',
      }
      stateStore.pushNetworkRequest(req)

      const entry = stateStore.requests[0]
      expect(entry.request.method).toBe('POST')
      expect(entry.request.url).toBe('https://api.example.com/users')
      expect(entry.request.headers).toEqual({ 'Content-Type': 'application/json' })
      expect(entry.request.body).toEqual({ name: 'Alice' })
    })
  })

  // ── pushNetworkResponse ────────────────────────────────────────────

  describe('pushNetworkResponse', () => {
    it('attaches a response to a matching request by ID', () => {
      const req = makeNetworkRequest('req-1')
      stateStore.pushNetworkRequest(req)

      const res = makeNetworkResponse('req-1', 200, 150)
      stateStore.pushNetworkResponse(res)

      expect(stateStore.requests).toHaveLength(1)
      expect(stateStore.requests[0].request).toBe(req)
      expect(stateStore.requests[0].response).toBe(res)
    })

    it('creates a new entry with placeholder request when no match exists', () => {
      const res = makeNetworkResponse('orphan-1', 404, 50)
      stateStore.pushNetworkResponse(res)

      expect(stateStore.requests).toHaveLength(1)
      const entry = stateStore.requests[0]
      expect(entry.response).toBe(res)
      expect(entry.request.id).toBe('orphan-1')
      expect(entry.request.method).toBe('?')
      expect(entry.request.url).toBe('?')
      expect(entry.request.headers).toEqual({})
      expect(entry.request.timestamp).toBe(res.timestamp)
    })

    it('matches the correct request when multiple requests exist', () => {
      stateStore.pushNetworkRequest(makeNetworkRequest('req-1'))
      stateStore.pushNetworkRequest(makeNetworkRequest('req-2'))
      stateStore.pushNetworkRequest(makeNetworkRequest('req-3'))

      const res = makeNetworkResponse('req-2', 201)
      stateStore.pushNetworkResponse(res)

      expect(stateStore.requests[0].response).toBeUndefined()
      expect(stateStore.requests[1].response).toBe(res)
      expect(stateStore.requests[2].response).toBeUndefined()
    })

    it('overwrites an existing response if the same request receives a second response', () => {
      stateStore.pushNetworkRequest(makeNetworkRequest('req-1'))

      const res1 = makeNetworkResponse('req-1', 200, 100)
      stateStore.pushNetworkResponse(res1)
      expect(stateStore.requests[0].response).toBe(res1)

      const res2 = makeNetworkResponse('req-1', 304, 50)
      stateStore.pushNetworkResponse(res2)
      expect(stateStore.requests[0].response).toBe(res2)
      expect(stateStore.requests).toHaveLength(1)
    })

    it('does not increase the request count when matching an existing entry', () => {
      stateStore.pushNetworkRequest(makeNetworkRequest('req-1'))
      expect(stateStore.requests).toHaveLength(1)

      stateStore.pushNetworkResponse(makeNetworkResponse('req-1'))
      expect(stateStore.requests).toHaveLength(1)
    })

    it('unmatched response increments request count (new entry added)', () => {
      stateStore.pushNetworkRequest(makeNetworkRequest('req-1'))
      expect(stateStore.requests).toHaveLength(1)

      stateStore.pushNetworkResponse(makeNetworkResponse('orphan'))
      expect(stateStore.requests).toHaveLength(2)
    })
  })

  // ── pushConsole ────────────────────────────────────────────────────

  describe('pushConsole', () => {
    it('stores console entries', () => {
      const entry = makeConsoleEntry('warn')
      stateStore.pushConsole(entry)

      expect(stateStore.consoleEntries).toHaveLength(1)
      expect(stateStore.consoleEntries[0]).toBe(entry)
    })

    it('preserves level and args', () => {
      const entry: ConsolePayload = {
        level: 'error',
        args: ['Error:', { code: 500 }],
        timestamp: new Date().toISOString(),
      }
      stateStore.pushConsole(entry)

      expect(stateStore.consoleEntries[0].level).toBe('error')
      expect(stateStore.consoleEntries[0].args).toEqual(['Error:', { code: 500 }])
    })

    it('caps at 500 entries, dropping the oldest on overflow', () => {
      for (let i = 0; i < 501; i++) {
        stateStore.pushConsole({
          level: 'log',
          args: [`msg-${i}`],
          timestamp: new Date(i).toISOString(),
        })
      }
      expect(stateStore.consoleEntries).toHaveLength(500)
      expect(stateStore.consoleEntries[0].args[0]).toBe('msg-1')
      expect(stateStore.consoleEntries[499].args[0]).toBe('msg-500')
    })
  })

  // ── pushSagaEffect ────────────────────────────────────────────────

  describe('pushSagaEffect', () => {
    it('stores a saga effect', () => {
      const effect = makeSagaEffect('PUT')
      stateStore.pushSagaEffect(effect)

      expect(stateStore.sagaEffects).toHaveLength(1)
      expect(stateStore.sagaEffects[0]).toBe(effect)
    })

    it('caps at 200 entries, dropping the oldest on overflow', () => {
      for (let i = 0; i < 201; i++) {
        stateStore.pushSagaEffect({
          effectType: `EFFECT_${i}`,
          timestamp: new Date(i).toISOString(),
        })
      }
      expect(stateStore.sagaEffects).toHaveLength(200)
      expect(stateStore.sagaEffects[0].effectType).toBe('EFFECT_1')
      expect(stateStore.sagaEffects[199].effectType).toBe('EFFECT_200')
    })

    it('stores optional fields like label and parentId', () => {
      const effect: SagaEffectPayload = {
        effectType: 'CALL',
        label: 'fetchUser',
        parentId: 42,
        timestamp: new Date().toISOString(),
      }
      stateStore.pushSagaEffect(effect)

      expect(stateStore.sagaEffects[0].label).toBe('fetchUser')
      expect(stateStore.sagaEffects[0].parentId).toBe(42)
    })
  })

  // ── setCurrentState ────────────────────────────────────────────────

  describe('setCurrentState', () => {
    it('stores the current state', () => {
      const state = { user: { name: 'Alice' }, count: 42 }
      stateStore.setCurrentState(state)

      expect(stateStore.currentState).toBe(state)
    })

    it('overwrites the previous state', () => {
      stateStore.setCurrentState({ version: 1 })
      stateStore.setCurrentState({ version: 2 })

      expect(stateStore.currentState).toEqual({ version: 2 })
    })

    it('starts as null before any state is set', () => {
      expect(stateStore.currentState).toBeNull()
    })
  })

  // ── setNavState ────────────────────────────────────────────────────

  describe('setNavState', () => {
    it('stores navigation state', () => {
      const nav = makeNavState('/settings')
      stateStore.setNavState(nav)

      expect(stateStore.navState).toBe(nav)
      expect(stateStore.navState?.currentRoute).toBe('/settings')
    })

    it('overwrites previous navigation state', () => {
      stateStore.setNavState(makeNavState('/home'))
      stateStore.setNavState(makeNavState('/profile'))

      expect(stateStore.navState?.currentRoute).toBe('/profile')
    })

    it('starts as null', () => {
      expect(stateStore.navState).toBeNull()
    })
  })

  // ── setSnapshot ────────────────────────────────────────────────────

  describe('setSnapshot', () => {
    it('stores a snapshot', () => {
      const snapshot = makeSnapshot()
      stateStore.setSnapshot(snapshot)

      expect(stateStore.latestSnapshot).toBe(snapshot)
    })

    it('overwrites the previous snapshot', () => {
      const snap1 = makeSnapshot()
      const snap2 = makeSnapshot()
      snap2.meta.platform = 'android'

      stateStore.setSnapshot(snap1)
      stateStore.setSnapshot(snap2)

      expect(stateStore.latestSnapshot?.meta.platform).toBe('android')
    })

    it('starts as null', () => {
      expect(stateStore.latestSnapshot).toBeNull()
    })

    it('stores full MMKV data', () => {
      const snapshot = makeSnapshot()
      stateStore.setSnapshot(snapshot)

      expect(stateStore.latestSnapshot?.mmkv.plain.keys).toEqual(['key1'])
      expect(stateStore.latestSnapshot?.mmkv.plain.data).toEqual({ key1: 'val1' })
      expect(stateStore.latestSnapshot?.mmkv.encrypted.keys).toEqual([])
    })
  })

  // ── clear ──────────────────────────────────────────────────────────

  describe('clear', () => {
    it('resets all collections to empty', () => {
      // Populate everything
      stateStore.pushAction(makeAction(1))
      stateStore.pushNetworkRequest(makeNetworkRequest('req-1'))
      stateStore.pushConsole(makeConsoleEntry())
      stateStore.pushSagaEffect(makeSagaEffect())
      stateStore.setNavState(makeNavState())
      stateStore.setCurrentState({ data: true })
      stateStore.setSnapshot(makeSnapshot())

      // Verify populated
      expect(stateStore.actions).toHaveLength(1)
      expect(stateStore.requests).toHaveLength(1)
      expect(stateStore.consoleEntries).toHaveLength(1)
      expect(stateStore.sagaEffects).toHaveLength(1)
      expect(stateStore.navState).not.toBeNull()
      expect(stateStore.currentState).not.toBeNull()
      expect(stateStore.latestSnapshot).not.toBeNull()

      stateStore.clear()

      expect(stateStore.actions).toEqual([])
      expect(stateStore.requests).toEqual([])
      expect(stateStore.consoleEntries).toEqual([])
      expect(stateStore.sagaEffects).toEqual([])
      expect(stateStore.navState).toBeNull()
      expect(stateStore.currentState).toBeNull()
      expect(stateStore.latestSnapshot).toBeNull()
    })

    it('allows re-population after clear', () => {
      stateStore.pushAction(makeAction(1))
      stateStore.clear()
      stateStore.pushAction(makeAction(2))

      expect(stateStore.actions).toHaveLength(1)
      expect(stateStore.actions[0].type).toBe('ACTION_2')
    })

    it('notifies listeners', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)

      stateStore.clear()
      expect(listener).toHaveBeenCalled()
    })
  })

  // ── subscribe ──────────────────────────────────────────────────────

  describe('subscribe', () => {
    it('calls listener on pushAction', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.pushAction(makeAction(1))

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on pushNetworkRequest', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.pushNetworkRequest(makeNetworkRequest('req-1'))

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on pushNetworkResponse', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.pushNetworkResponse(makeNetworkResponse('orphan'))

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on pushConsole', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.pushConsole(makeConsoleEntry())

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on pushSagaEffect', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.pushSagaEffect(makeSagaEffect())

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on setCurrentState', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.setCurrentState({ test: true })

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on setNavState', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.setNavState(makeNavState())

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on setSnapshot', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.setSnapshot(makeSnapshot())

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('calls listener on clear', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)
      stateStore.clear()

      expect(listener).toHaveBeenCalledTimes(1)
    })

    it('supports multiple listeners', () => {
      const listener1 = jest.fn()
      const listener2 = jest.fn()
      stateStore.subscribe(listener1)
      stateStore.subscribe(listener2)

      stateStore.pushAction(makeAction(1))

      expect(listener1).toHaveBeenCalledTimes(1)
      expect(listener2).toHaveBeenCalledTimes(1)
    })

    it('returns an unsubscribe function that removes the listener', () => {
      const listener = jest.fn()
      const unsub = stateStore.subscribe(listener)

      stateStore.pushAction(makeAction(1))
      expect(listener).toHaveBeenCalledTimes(1)

      unsub()

      stateStore.pushAction(makeAction(2))
      expect(listener).toHaveBeenCalledTimes(1) // not called again
    })

    it('unsubscribe only removes the targeted listener', () => {
      const listener1 = jest.fn()
      const listener2 = jest.fn()
      const unsub1 = stateStore.subscribe(listener1)
      stateStore.subscribe(listener2)

      unsub1()
      stateStore.pushAction(makeAction(1))

      expect(listener1).not.toHaveBeenCalled()
      expect(listener2).toHaveBeenCalledTimes(1)
    })

    it('calling unsubscribe multiple times is safe (no-op)', () => {
      const listener = jest.fn()
      const unsub = stateStore.subscribe(listener)

      unsub()
      unsub() // should not throw

      stateStore.pushAction(makeAction(1))
      expect(listener).not.toHaveBeenCalled()
    })

    it('listener errors are silently caught and do not affect other listeners', () => {
      const badListener = jest.fn(() => {
        throw new Error('listener crash')
      })
      const goodListener = jest.fn()

      stateStore.subscribe(badListener)
      stateStore.subscribe(goodListener)

      // Should not throw
      expect(() => stateStore.pushAction(makeAction(1))).not.toThrow()
      expect(badListener).toHaveBeenCalledTimes(1)
      expect(goodListener).toHaveBeenCalledTimes(1)
    })

    it('tracks cumulative notifications across multiple mutations', () => {
      const listener = jest.fn()
      stateStore.subscribe(listener)

      stateStore.pushAction(makeAction(1))
      stateStore.pushConsole(makeConsoleEntry())
      stateStore.setCurrentState({ v: 1 })

      expect(listener).toHaveBeenCalledTimes(3)
    })
  })

  // ── getState (direct property access on singleton) ─────────────────

  describe('state access', () => {
    it('exposes the full current state via public properties', () => {
      const action = makeAction(1)
      const req = makeNetworkRequest('req-1')
      const console1 = makeConsoleEntry()
      const sagaFx = makeSagaEffect()
      const nav = makeNavState('/home')
      const state = { user: 'Alice' }
      const snapshot = makeSnapshot()

      stateStore.pushAction(action)
      stateStore.pushNetworkRequest(req)
      stateStore.pushConsole(console1)
      stateStore.pushSagaEffect(sagaFx)
      stateStore.setNavState(nav)
      stateStore.setCurrentState(state)
      stateStore.setSnapshot(snapshot)

      expect(stateStore.actions).toEqual([action])
      expect(stateStore.requests).toEqual([{ request: req }])
      expect(stateStore.consoleEntries).toEqual([console1])
      expect(stateStore.sagaEffects).toEqual([sagaFx])
      expect(stateStore.navState).toBe(nav)
      expect(stateStore.currentState).toBe(state)
      expect(stateStore.latestSnapshot).toBe(snapshot)
    })

    it('returns empty arrays and null for a fresh/cleared store', () => {
      expect(stateStore.actions).toEqual([])
      expect(stateStore.requests).toEqual([])
      expect(stateStore.consoleEntries).toEqual([])
      expect(stateStore.sagaEffects).toEqual([])
      expect(stateStore.navState).toBeNull()
      expect(stateStore.currentState).toBeNull()
      expect(stateStore.latestSnapshot).toBeNull()
    })
  })

  // ── Circular buffer edge cases ─────────────────────────────────────

  describe('circular buffer edge cases', () => {
    it('actions buffer exactly at capacity (500) does not drop', () => {
      for (let i = 0; i < 500; i++) {
        stateStore.pushAction(makeAction(i))
      }
      expect(stateStore.actions).toHaveLength(500)
      expect(stateStore.actions[0].type).toBe('ACTION_0')
      expect(stateStore.actions[499].type).toBe('ACTION_499')
    })

    it('network requests exactly at capacity (200) does not drop', () => {
      for (let i = 0; i < 200; i++) {
        stateStore.pushNetworkRequest(makeNetworkRequest(`req-${i}`))
      }
      expect(stateStore.requests).toHaveLength(200)
      expect(stateStore.requests[0].request.id).toBe('req-0')
    })

    it('console entries exactly at capacity (500) does not drop', () => {
      for (let i = 0; i < 500; i++) {
        stateStore.pushConsole({
          level: 'log',
          args: [`msg-${i}`],
          timestamp: new Date(i).toISOString(),
        })
      }
      expect(stateStore.consoleEntries).toHaveLength(500)
      expect(stateStore.consoleEntries[0].args[0]).toBe('msg-0')
    })

    it('saga effects exactly at capacity (200) does not drop', () => {
      for (let i = 0; i < 200; i++) {
        stateStore.pushSagaEffect({
          effectType: `EFFECT_${i}`,
          timestamp: new Date(i).toISOString(),
        })
      }
      expect(stateStore.sagaEffects).toHaveLength(200)
      expect(stateStore.sagaEffects[0].effectType).toBe('EFFECT_0')
    })

    it('pushNetworkResponse for orphan enforces the 200 request cap', () => {
      // Fill to capacity with requests
      for (let i = 0; i < 200; i++) {
        stateStore.pushNetworkRequest(makeNetworkRequest(`req-${i}`))
      }
      expect(stateStore.requests).toHaveLength(200)

      // Orphan response adds a new entry and enforces the cap
      stateStore.pushNetworkResponse(makeNetworkResponse('orphan'))
      expect(stateStore.requests).toHaveLength(200)
      // Oldest (req-0) was shifted out
      expect(stateStore.requests[0].request.id).toBe('req-1')
      expect(stateStore.requests[199].request.id).toBe('orphan')
    })
  })

  // ── Integration: request + response lifecycle ──────────────────────

  describe('network request/response lifecycle', () => {
    it('handles a full request-response cycle', () => {
      const req = makeNetworkRequest('cycle-1', 'https://api.example.com/data')
      stateStore.pushNetworkRequest(req)

      expect(stateStore.requests[0].response).toBeUndefined()

      const res = makeNetworkResponse('cycle-1', 200, 250)
      stateStore.pushNetworkResponse(res)

      const entry = stateStore.requests[0]
      expect(entry.request.url).toBe('https://api.example.com/data')
      expect(entry.response?.status).toBe(200)
      expect(entry.response?.duration).toBe(250)
    })

    it('handles multiple interleaved request/response pairs', () => {
      stateStore.pushNetworkRequest(makeNetworkRequest('a', 'https://a.com'))
      stateStore.pushNetworkRequest(makeNetworkRequest('b', 'https://b.com'))

      stateStore.pushNetworkResponse(makeNetworkResponse('b', 200))
      stateStore.pushNetworkResponse(makeNetworkResponse('a', 404))

      expect(stateStore.requests[0].request.id).toBe('a')
      expect(stateStore.requests[0].response?.status).toBe(404)
      expect(stateStore.requests[1].request.id).toBe('b')
      expect(stateStore.requests[1].response?.status).toBe(200)
    })

    it('orphan response creates entry with "?" placeholders for method and url', () => {
      stateStore.pushNetworkResponse(makeNetworkResponse('ghost', 500, 0))

      const entry = stateStore.requests[0]
      expect(entry.request.method).toBe('?')
      expect(entry.request.url).toBe('?')
      expect(entry.request.id).toBe('ghost')
      expect(entry.response?.status).toBe(500)
    })
  })
})

function makeAnalyticsEvent(overrides: Partial<AnalyticsEventPayload> = {}): AnalyticsEventPayload {
  return {
    name: 'screen_view',
    props: { screen: 'Home' },
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

describe('analytics events', () => {
  beforeEach(() => stateStore.clear())

  it('pushAnalyticsEvent adds an event', () => {
    const e = makeAnalyticsEvent({ name: 'tap_button' })
    stateStore.pushAnalyticsEvent(e)
    expect(stateStore.analyticsEvents).toHaveLength(1)
    expect(stateStore.analyticsEvents[0]).toBe(e)
  })

  it('trims analytics events to 500 max', () => {
    for (let i = 0; i < 501; i++)
      stateStore.pushAnalyticsEvent(makeAnalyticsEvent({ name: `e_${i}` }))
    expect(stateStore.analyticsEvents).toHaveLength(500)
    expect(stateStore.analyticsEvents[0].name).toBe('e_1')
    expect(stateStore.analyticsEvents[499].name).toBe('e_500')
  })

  it('clear empties analytics events', () => {
    stateStore.pushAnalyticsEvent(makeAnalyticsEvent())
    stateStore.clear()
    expect(stateStore.analyticsEvents).toEqual([])
  })
})

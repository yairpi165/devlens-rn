import type {
  Action,
  AnalyticsEvent,
  ConsoleEntry,
  NavState,
  NetworkRequest,
  NetworkResponse,
  SnapshotData,
} from '../store'
import { useDevToolsStore } from '../store'

const initialState = useDevToolsStore.getState()

beforeEach(() => {
  useDevToolsStore.setState(initialState, true)
})

// ── Helpers ────────────────────────────────────────────────────────

function makeAction(overrides: Partial<Action> = {}): Action {
  return {
    type: 'TEST_ACTION',
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

function makeNetworkRequest(overrides: Partial<NetworkRequest> = {}): NetworkRequest {
  return {
    id: 'req-1',
    method: 'GET',
    url: 'https://example.com/api',
    headers: {},
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

function makeNetworkResponse(overrides: Partial<NetworkResponse> = {}): NetworkResponse {
  return {
    id: 'req-1',
    status: 200,
    headers: {},
    duration: 150,
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

function makeNavState(overrides: Partial<NavState> = {}): NavState {
  return {
    state: { routes: [] },
    currentRoute: 'Home',
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

function makeConsoleEntry(overrides: Partial<ConsoleEntry> = {}): ConsoleEntry {
  return {
    level: 'log',
    args: ['hello'],
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

function makeSnapshot(overrides: Partial<SnapshotData> = {}): SnapshotData {
  return {
    meta: { timestamp: new Date().toISOString(), platform: 'ios' },
    mmkv: {
      plain: { keys: ['key1'], data: { key1: 'value1' } },
      encrypted: { keys: [], data: {} },
    },
    ...overrides,
  }
}

function makeAnalyticsEvent(overrides: Partial<AnalyticsEvent> = {}): AnalyticsEvent {
  return {
    name: 'screen_view',
    props: { screen: 'Home' },
    timestamp: new Date().toISOString(),
    ...overrides,
  }
}

// ── Connection ─────────────────────────────────────────────────────

describe('connection state', () => {
  describe('initial state', () => {
    it('has status "connecting" and appConnected false', () => {
      const s = useDevToolsStore.getState()
      expect(s.status).toBe('connecting')
      expect(s.appConnected).toBe(false)
    })

    it('starts with empty collections and null singletons', () => {
      const s = useDevToolsStore.getState()
      expect(s.actions).toEqual([])
      expect(s.currentState).toBeNull()
      expect(s.networkEntries).toEqual([])
      expect(s.navState).toBeNull()
      expect(s.navHistory).toEqual([])
      expect(s.consoleEntries).toEqual([])
      expect(s.snapshot).toBeNull()
    })
  })

  describe('setStatus', () => {
    it('updates connection status', () => {
      useDevToolsStore.getState().setStatus('connected')
      expect(useDevToolsStore.getState().status).toBe('connected')
    })

    it('accepts all valid status values', () => {
      for (const status of ['connecting', 'connected', 'disconnected'] as const) {
        useDevToolsStore.getState().setStatus(status)
        expect(useDevToolsStore.getState().status).toBe(status)
      }
    })
  })

  describe('setAppConnected', () => {
    it('sets appConnected to true', () => {
      useDevToolsStore.getState().setAppConnected(true)
      expect(useDevToolsStore.getState().appConnected).toBe(true)
    })

    it('sets appConnected to false', () => {
      useDevToolsStore.getState().setAppConnected(true)
      useDevToolsStore.getState().setAppConnected(false)
      expect(useDevToolsStore.getState().appConnected).toBe(false)
    })
  })
})

// ── Redux State ────────────────────────────────────────────────────

describe('pushAction', () => {
  it('adds an action to the list', () => {
    const action = makeAction({ type: 'INCREMENT' })
    useDevToolsStore.getState().pushAction(action)

    const s = useDevToolsStore.getState()
    expect(s.actions).toHaveLength(1)
    expect(s.actions[0]).toBe(action)
  })

  it('appends actions in order', () => {
    const a1 = makeAction({ type: 'FIRST' })
    const a2 = makeAction({ type: 'SECOND' })
    const a3 = makeAction({ type: 'THIRD' })
    useDevToolsStore.getState().pushAction(a1)
    useDevToolsStore.getState().pushAction(a2)
    useDevToolsStore.getState().pushAction(a3)

    const types = useDevToolsStore.getState().actions.map((a) => a.type)
    expect(types).toEqual(['FIRST', 'SECOND', 'THIRD'])
  })

  it('does not update currentState from action (state comes via full_state)', () => {
    const prevState = { count: 1 }
    useDevToolsStore.getState().setCurrentState(prevState)

    const action = makeAction({ type: 'SET_USER', state: { user: { name: 'Alice' } } })
    useDevToolsStore.getState().pushAction(action)

    expect(useDevToolsStore.getState().currentState).toBe(prevState)
  })

  it('trims actions to 500 max', () => {
    // Pre-fill with 500 actions
    const existing = Array.from({ length: 500 }, (_, i) => makeAction({ type: `ACTION_${i}` }))
    useDevToolsStore.setState({ actions: existing })

    // Push one more
    const overflow = makeAction({ type: 'OVERFLOW' })
    useDevToolsStore.getState().pushAction(overflow)

    const actions = useDevToolsStore.getState().actions
    expect(actions).toHaveLength(500)
    // The first action should have been trimmed
    expect(actions[0].type).toBe('ACTION_1')
    // The last action is our new one
    expect(actions[actions.length - 1].type).toBe('OVERFLOW')
  })

  it('keeps exactly 500 when adding to 499 existing', () => {
    const existing = Array.from({ length: 499 }, (_, i) => makeAction({ type: `ACTION_${i}` }))
    useDevToolsStore.setState({ actions: existing })

    useDevToolsStore.getState().pushAction(makeAction({ type: 'LAST' }))

    expect(useDevToolsStore.getState().actions).toHaveLength(500)
    expect(useDevToolsStore.getState().actions[0].type).toBe('ACTION_0')
  })

  it('replaces currentState with undefined .state (nullish coalescing)', () => {
    const prevState = { count: 1 }
    useDevToolsStore.getState().setCurrentState(prevState)

    // action.state is explicitly undefined — should fall through to previous
    const action = makeAction({ type: 'UNDEF', state: undefined })
    useDevToolsStore.getState().pushAction(action)

    // ?? means undefined falls through to previous
    expect(useDevToolsStore.getState().currentState).toBe(prevState)
  })
})

describe('setActions', () => {
  it('replaces the actions array entirely', () => {
    useDevToolsStore.getState().pushAction(makeAction({ type: 'OLD' }))

    const newActions = [makeAction({ type: 'NEW_1' }), makeAction({ type: 'NEW_2' })]
    useDevToolsStore.getState().setActions(newActions)

    expect(useDevToolsStore.getState().actions).toBe(newActions)
    expect(useDevToolsStore.getState().actions).toHaveLength(2)
  })
})

describe('setCurrentState', () => {
  it('sets currentState directly', () => {
    const state = { foo: 'bar' }
    useDevToolsStore.getState().setCurrentState(state)
    expect(useDevToolsStore.getState().currentState).toBe(state)
  })
})

// ── Network ────────────────────────────────────────────────────────

describe('pushNetworkRequest', () => {
  it('adds a network entry with request and no response', () => {
    const req = makeNetworkRequest()
    useDevToolsStore.getState().pushNetworkRequest(req)

    const entries = useDevToolsStore.getState().networkEntries
    expect(entries).toHaveLength(1)
    expect(entries[0].request).toBe(req)
    expect(entries[0].response).toBeUndefined()
  })

  it('trims to 200 max entries', () => {
    const existing = Array.from({ length: 200 }, (_, i) => ({
      request: makeNetworkRequest({ id: `req-${i}` }),
    }))
    useDevToolsStore.setState({ networkEntries: existing })

    const overflow = makeNetworkRequest({ id: 'req-overflow' })
    useDevToolsStore.getState().pushNetworkRequest(overflow)

    const entries = useDevToolsStore.getState().networkEntries
    expect(entries).toHaveLength(200)
    // First entry should be req-1 (req-0 was trimmed)
    expect(entries[0].request.id).toBe('req-1')
    expect(entries[entries.length - 1].request.id).toBe('req-overflow')
  })

  it('keeps exactly 200 when adding to 199 existing', () => {
    const existing = Array.from({ length: 199 }, (_, i) => ({
      request: makeNetworkRequest({ id: `req-${i}` }),
    }))
    useDevToolsStore.setState({ networkEntries: existing })

    useDevToolsStore.getState().pushNetworkRequest(makeNetworkRequest({ id: 'last' }))

    expect(useDevToolsStore.getState().networkEntries).toHaveLength(200)
    expect(useDevToolsStore.getState().networkEntries[0].request.id).toBe('req-0')
  })
})

describe('pushNetworkResponse', () => {
  it('matches response to existing request by ID', () => {
    const req = makeNetworkRequest({ id: 'match-me' })
    useDevToolsStore.getState().pushNetworkRequest(req)

    const res = makeNetworkResponse({ id: 'match-me', status: 201, duration: 300 })
    useDevToolsStore.getState().pushNetworkResponse(res)

    const entry = useDevToolsStore.getState().networkEntries[0]
    expect(entry.response).toBeDefined()
    expect(entry.response!.status).toBe(201)
    expect(entry.response!.duration).toBe(300)
  })

  it('does not modify entries with non-matching IDs', () => {
    useDevToolsStore.getState().pushNetworkRequest(makeNetworkRequest({ id: 'a' }))
    useDevToolsStore.getState().pushNetworkRequest(makeNetworkRequest({ id: 'b' }))

    useDevToolsStore.getState().pushNetworkResponse(makeNetworkResponse({ id: 'a', status: 200 }))

    const entries = useDevToolsStore.getState().networkEntries
    expect(entries[0].response).toBeDefined()
    expect(entries[1].response).toBeUndefined()
  })

  it('creates a stub entry for unmatched responses', () => {
    useDevToolsStore.getState().pushNetworkRequest(makeNetworkRequest({ id: 'existing' }))

    useDevToolsStore.getState().pushNetworkResponse(makeNetworkResponse({ id: 'nonexistent' }))

    const entries = useDevToolsStore.getState().networkEntries
    expect(entries).toHaveLength(2)
    expect(entries[0].response).toBeUndefined() // existing request untouched
    expect(entries[1].request.id).toBe('nonexistent')
    expect(entries[1].response?.status).toBe(200)
  })
})

describe('setNetworkEntries', () => {
  it('replaces all network entries', () => {
    useDevToolsStore.getState().pushNetworkRequest(makeNetworkRequest())

    const newEntries = [
      { request: makeNetworkRequest({ id: 'new-1' }) },
      { request: makeNetworkRequest({ id: 'new-2' }) },
    ]
    useDevToolsStore.getState().setNetworkEntries(newEntries)

    expect(useDevToolsStore.getState().networkEntries).toBe(newEntries)
  })
})

// ── Navigation ─────────────────────────────────────────────────────

describe('setNavState', () => {
  it('sets navState', () => {
    const nav = makeNavState({ currentRoute: 'Profile' })
    useDevToolsStore.getState().setNavState(nav)

    expect(useDevToolsStore.getState().navState).toBe(nav)
  })

  it('adds to navHistory when route changes', () => {
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home' }))
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Profile' }))

    const history = useDevToolsStore.getState().navHistory
    expect(history).toHaveLength(2)
    // First entry: from null to Home
    expect(history[0]).toMatchObject({ from: null, to: 'Home' })
    // Second entry: from Home to Profile
    expect(history[1]).toMatchObject({ from: 'Home', to: 'Profile' })
  })

  it('does NOT add to navHistory when route stays the same', () => {
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home' }))
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home' }))
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home' }))

    const history = useDevToolsStore.getState().navHistory
    // Only the first transition (null -> Home) is recorded
    expect(history).toHaveLength(1)
  })

  it('uses navState.action when present', () => {
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home', action: 'Push' }))

    expect(useDevToolsStore.getState().navHistory[0].action).toBe('Push')
  })

  it('defaults action to "Navigate" when not provided', () => {
    useDevToolsStore
      .getState()
      .setNavState(makeNavState({ currentRoute: 'Home', action: undefined }))

    expect(useDevToolsStore.getState().navHistory[0].action).toBe('Navigate')
  })

  it('records timestamp from navState', () => {
    const ts = '2025-01-01T00:00:00.000Z'
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home', timestamp: ts }))

    expect(useDevToolsStore.getState().navHistory[0].timestamp).toBe(ts)
  })

  it('trims navHistory to 100 entries', () => {
    // Build up 100 entries by navigating to 101 unique routes
    // (first transition is null -> Route_0, so 101 transitions = 101 entries,
    //  but the buffer trims to keep last 100)
    for (let i = 0; i <= 100; i++) {
      useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: `Route_${i}` }))
    }

    const history = useDevToolsStore.getState().navHistory
    expect(history).toHaveLength(100)
    // First entry should be from Route_0 to Route_1 (the null->Route_0 was trimmed)
    expect(history[0]).toMatchObject({ from: 'Route_0', to: 'Route_1' })
    expect(history[history.length - 1]).toMatchObject({ from: 'Route_99', to: 'Route_100' })
  })

  it('updates navState even when route has not changed', () => {
    const nav1 = makeNavState({ currentRoute: 'Home', state: { routes: [{ name: 'Home' }] } })
    const nav2 = makeNavState({
      currentRoute: 'Home',
      state: { routes: [{ name: 'Home' }, { name: 'Modal' }] },
    })

    useDevToolsStore.getState().setNavState(nav1)
    useDevToolsStore.getState().setNavState(nav2)

    // navState is always updated
    expect(useDevToolsStore.getState().navState).toBe(nav2)
    // But history is not duplicated
    expect(useDevToolsStore.getState().navHistory).toHaveLength(1)
  })
})

// ── Console ────────────────────────────────────────────────────────

describe('pushConsole', () => {
  it('adds a console entry', () => {
    const entry = makeConsoleEntry({ level: 'error', args: ['crash!'] })
    useDevToolsStore.getState().pushConsole(entry)

    const entries = useDevToolsStore.getState().consoleEntries
    expect(entries).toHaveLength(1)
    expect(entries[0]).toBe(entry)
  })

  it('preserves order of entries', () => {
    useDevToolsStore.getState().pushConsole(makeConsoleEntry({ args: ['first'] }))
    useDevToolsStore.getState().pushConsole(makeConsoleEntry({ args: ['second'] }))
    useDevToolsStore.getState().pushConsole(makeConsoleEntry({ args: ['third'] }))

    const args = useDevToolsStore.getState().consoleEntries.map((e) => e.args[0])
    expect(args).toEqual(['first', 'second', 'third'])
  })

  it('trims to 500 max entries', () => {
    const existing = Array.from({ length: 500 }, (_, i) => makeConsoleEntry({ args: [`log_${i}`] }))
    useDevToolsStore.setState({ consoleEntries: existing })

    useDevToolsStore.getState().pushConsole(makeConsoleEntry({ args: ['overflow'] }))

    const entries = useDevToolsStore.getState().consoleEntries
    expect(entries).toHaveLength(500)
    expect(entries[0].args[0]).toBe('log_1')
    expect(entries[entries.length - 1].args[0]).toBe('overflow')
  })
})

describe('setConsoleEntries', () => {
  it('replaces console entries entirely', () => {
    useDevToolsStore.getState().pushConsole(makeConsoleEntry())

    const newEntries = [makeConsoleEntry({ level: 'warn' })]
    useDevToolsStore.getState().setConsoleEntries(newEntries)

    expect(useDevToolsStore.getState().consoleEntries).toBe(newEntries)
  })
})

describe('clearConsole', () => {
  it('empties consoleEntries', () => {
    useDevToolsStore.getState().pushConsole(makeConsoleEntry())
    useDevToolsStore.getState().pushConsole(makeConsoleEntry())

    useDevToolsStore.getState().clearConsole()

    expect(useDevToolsStore.getState().consoleEntries).toEqual([])
  })

  it('does not affect other state', () => {
    const action = makeAction()
    useDevToolsStore.getState().pushAction(action)
    useDevToolsStore.getState().pushConsole(makeConsoleEntry())

    useDevToolsStore.getState().clearConsole()

    expect(useDevToolsStore.getState().consoleEntries).toEqual([])
    expect(useDevToolsStore.getState().actions).toHaveLength(1)
  })
})

// ── Snapshot ───────────────────────────────────────────────────────

describe('setSnapshot', () => {
  it('sets snapshot data', () => {
    const snapshot = makeSnapshot()
    useDevToolsStore.getState().setSnapshot(snapshot)

    expect(useDevToolsStore.getState().snapshot).toBe(snapshot)
  })

  it('replaces previous snapshot', () => {
    useDevToolsStore
      .getState()
      .setSnapshot(makeSnapshot({ meta: { timestamp: 'old', platform: 'ios' } }))
    const newSnapshot = makeSnapshot({ meta: { timestamp: 'new', platform: 'android' } })
    useDevToolsStore.getState().setSnapshot(newSnapshot)

    expect(useDevToolsStore.getState().snapshot).toBe(newSnapshot)
    expect(useDevToolsStore.getState().snapshot!.meta.platform).toBe('android')
  })
})

// ── clearSession ───────────────────────────────────────────────────

describe('clearSession', () => {
  it('resets all data collections and singletons', () => {
    // Populate everything
    useDevToolsStore.getState().pushAction(makeAction())
    useDevToolsStore.getState().setCurrentState({ foo: 'bar' })
    useDevToolsStore.getState().pushNetworkRequest(makeNetworkRequest())
    useDevToolsStore.getState().setNavState(makeNavState({ currentRoute: 'Home' }))
    useDevToolsStore.getState().pushConsole(makeConsoleEntry())
    useDevToolsStore.getState().pushAnalyticsEvent(makeAnalyticsEvent())
    useDevToolsStore.getState().setSnapshot(makeSnapshot())
    useDevToolsStore.getState().setStatus('connected')

    // Clear
    useDevToolsStore.getState().clearSession()

    const s = useDevToolsStore.getState()
    expect(s.actions).toEqual([])
    expect(s.currentState).toBeNull()
    expect(s.networkEntries).toEqual([])
    expect(s.navState).toBeNull()
    expect(s.navHistory).toEqual([])
    expect(s.consoleEntries).toEqual([])
    expect(s.analyticsEvents).toEqual([])
    expect(s.snapshot).toBeNull()
  })

  it('sets appConnected to true', () => {
    useDevToolsStore.getState().setAppConnected(false)
    useDevToolsStore.getState().clearSession()

    expect(useDevToolsStore.getState().appConnected).toBe(true)
  })

  it('does NOT reset connection status', () => {
    useDevToolsStore.getState().setStatus('connected')
    useDevToolsStore.getState().clearSession()

    // clearSession doesn't touch `status`
    expect(useDevToolsStore.getState().status).toBe('connected')
  })
})

// ── Analytics ──────────────────────────────────────────────────────

describe('analytics events', () => {
  it('pushAnalyticsEvent appends an event', () => {
    useDevToolsStore.getState().pushAnalyticsEvent(makeAnalyticsEvent({ name: 'tap' }))
    expect(useDevToolsStore.getState().analyticsEvents).toHaveLength(1)
    expect(useDevToolsStore.getState().analyticsEvents[0].name).toBe('tap')
  })

  it('trims to 500 max', () => {
    const existing = Array.from({ length: 500 }, (_, i) => makeAnalyticsEvent({ name: `e_${i}` }))
    useDevToolsStore.setState({ analyticsEvents: existing })
    useDevToolsStore.getState().pushAnalyticsEvent(makeAnalyticsEvent({ name: 'overflow' }))
    const events = useDevToolsStore.getState().analyticsEvents
    expect(events).toHaveLength(500)
    expect(events[0].name).toBe('e_1')
    expect(events[events.length - 1].name).toBe('overflow')
  })

  it('setAnalyticsEvents replaces the array', () => {
    useDevToolsStore.getState().pushAnalyticsEvent(makeAnalyticsEvent())
    const next = [makeAnalyticsEvent({ name: 'new' })]
    useDevToolsStore.getState().setAnalyticsEvents(next)
    expect(useDevToolsStore.getState().analyticsEvents).toBe(next)
  })

  it('clearSession empties analytics events', () => {
    useDevToolsStore.getState().pushAnalyticsEvent(makeAnalyticsEvent())
    useDevToolsStore.getState().clearSession()
    expect(useDevToolsStore.getState().analyticsEvents).toEqual([])
  })
})

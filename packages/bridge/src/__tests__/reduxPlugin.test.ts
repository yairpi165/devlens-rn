import { createReduxEnhancer } from '../plugins/reduxPlugin'
import type { AppToServerMessage } from '../types'

import { MockTransport } from './helpers/mockTransport'

// ── Helpers ──────────────────────────────────────────────────────────

const flush = () => new Promise<void>((resolve) => setImmediate(resolve))

function fakeCreateStore(
  reducer: (state: Record<string, unknown>, action: { type: string }) => Record<string, unknown>,
  preloadedState: Record<string, unknown>,
) {
  let state = preloadedState
  return {
    getState: () => state,
    dispatch: (action: { type: string; [key: string]: unknown }) => {
      state = reducer(state, action)
      return action
    },
  }
}

function createTestStore(
  transport: MockTransport,
  initialState: Record<string, unknown> = {},
  reducer = (state: Record<string, unknown>, action: { type: string }) => {
    switch (action.type) {
      case 'SET_USER':
        return { ...state, user: (action as Record<string, unknown>).user }
      case 'REMOVE_USER': {
        const { user: _, ...rest } = state
        return rest
      }
      case 'SET_COUNT':
        return { ...state, count: (action as Record<string, unknown>).count }
      case 'NOOP':
        return state
      default:
        return state
    }
  },
) {
  const enhancer = createReduxEnhancer(
    transport as unknown as Parameters<typeof createReduxEnhancer>[0],
  )
  const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
  return enhanced(reducer as never, initialState)
}

// Use fake timers globally so the 2s throttle timer doesn't keep Jest alive.
// setImmediate stays real so await flush() works normally.
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate'] })
})
afterEach(() => {
  jest.clearAllTimers()
  jest.useRealTimers()
})

// ── computeDiff (tested indirectly via dispatch messages) ────────────

describe('computeDiff (via dispatched action messages)', () => {
  let transport: MockTransport

  beforeEach(() => {
    transport = new MockTransport()
  })

  it('reports no diff when state does not change', async () => {
    const store = createTestStore(transport, { a: 1 })
    store.dispatch({ type: 'NOOP' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeUndefined()
    }
  })

  it('detects added keys', async () => {
    const store = createTestStore(transport, {})
    store.dispatch({ type: 'SET_USER', user: 'Alice' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeDefined()
      expect(msg.payload.stateDiff!.added).toEqual({ user: 'Alice' })
      expect(msg.payload.stateDiff!.removed).toEqual({})
      expect(msg.payload.stateDiff!.changed).toEqual({})
    }
  })

  it('detects removed keys', async () => {
    const store = createTestStore(transport, { user: 'Bob' })
    store.dispatch({ type: 'REMOVE_USER' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeDefined()
      expect(msg.payload.stateDiff!.removed).toEqual({ user: 'Bob' })
      expect(msg.payload.stateDiff!.added).toEqual({})
      expect(msg.payload.stateDiff!.changed).toEqual({})
    }
  })

  it('detects changed keys with before/after', async () => {
    const store = createTestStore(transport, { user: 'Alice' })
    store.dispatch({ type: 'SET_USER', user: 'Bob' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeDefined()
      expect(msg.payload.stateDiff!.changed).toEqual({
        user: { before: 'Alice', after: 'Bob' },
      })
      expect(msg.payload.stateDiff!.added).toEqual({})
      expect(msg.payload.stateDiff!.removed).toEqual({})
    }
  })

  it('detects multiple simultaneous changes (added + changed)', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const multiStore = enhanced(
      (state: Record<string, unknown>, action: { type: string }) => {
        if (action.type === 'MULTI') {
          return { ...state, newKey: 'hello', count: 99 }
        }
        return state
      },
      { count: 0 },
    )

    const before = transport.sentMessages.length
    multiStore.dispatch({ type: 'MULTI' })
    await flush()

    const msg = transport.sentMessages[before]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeDefined()
      expect(msg.payload.stateDiff!.added).toEqual({ newKey: 'hello' })
      expect(msg.payload.stateDiff!.changed).toEqual({
        count: { before: 0, after: 99 },
      })
      expect(msg.payload.stateDiff!.removed).toEqual({})
    }
  })

  it('detects simultaneous added + removed + changed', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced(
      (state: Record<string, unknown>, action: { type: string }) => {
        if (action.type === 'BIG_CHANGE') {
          const { toRemove: _, ...rest } = state
          return { ...rest, added: true, existing: 'changed' }
        }
        return state
      },
      { toRemove: 1, existing: 'original' },
    )

    store.dispatch({ type: 'BIG_CHANGE' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      const diff = msg.payload.stateDiff!
      expect(diff.added).toEqual({ added: true })
      expect(diff.removed).toEqual({ toRemove: 1 })
      expect(diff.changed).toEqual({
        existing: { before: 'original', after: 'changed' },
      })
    }
  })

  it('handles empty prev and empty next states', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced((state: Record<string, unknown>) => state, {})

    store.dispatch({ type: 'NOOP' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeUndefined()
    }
  })

  it('handles going from non-empty state to empty state', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced(
      (state: Record<string, unknown>, action: { type: string }) => {
        if (action.type === 'CLEAR') return {}
        return state
      },
      { a: 1, b: 2 },
    )

    store.dispatch({ type: 'CLEAR' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeDefined()
      expect(msg.payload.stateDiff!.removed).toEqual({ a: 1, b: 2 })
      expect(msg.payload.stateDiff!.added).toEqual({})
      expect(msg.payload.stateDiff!.changed).toEqual({})
    }
  })

  it('handles going from empty state to non-empty state', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced((state: Record<string, unknown>, action: { type: string }) => {
      if (action.type === 'POPULATE') return { x: 10, y: 20 }
      return state
    }, {})

    store.dispatch({ type: 'POPULATE' })
    await flush()

    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeDefined()
      expect(msg.payload.stateDiff!.added).toEqual({ x: 10, y: 20 })
      expect(msg.payload.stateDiff!.removed).toEqual({})
      expect(msg.payload.stateDiff!.changed).toEqual({})
    }
  })

  it('uses shallow (reference) equality for changed detection', async () => {
    const obj = { nested: true }
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced(
      (state: Record<string, unknown>, action: { type: string }) => {
        if (action.type === 'SAME_REF') return state
        if (action.type === 'NEW_REF') return { ...state, data: { nested: true } }
        return state
      },
      { data: obj },
    )

    store.dispatch({ type: 'SAME_REF' })
    await flush()
    const msg1 = transport.sentMessages[0]
    if (msg1.type === 'action') {
      expect(msg1.payload.stateDiff).toBeUndefined()
    }

    store.dispatch({ type: 'NEW_REF' })
    await flush()
    const msg2 = transport.sentMessages[1]
    if (msg2.type === 'action') {
      expect(msg2.payload.stateDiff).toBeDefined()
      expect(msg2.payload.stateDiff!.changed).toHaveProperty('data')
    }
  })
})

// ── createReduxEnhancer ──────────────────────────────────────────────

describe('createReduxEnhancer', () => {
  let transport: MockTransport

  beforeEach(() => {
    transport = new MockTransport()
  })

  it('dispatches action and sends an action message to transport', async () => {
    const store = createTestStore(transport, { count: 0 })
    store.dispatch({ type: 'SET_COUNT', count: 42 })
    await flush()

    expect(transport.sentMessages).toHaveLength(1)
    const msg = transport.sentMessages[0]
    expect(msg.type).toBe('action')
    if (msg.type === 'action') {
      expect(msg.payload.type).toBe('SET_COUNT')
      expect(msg.payload.action).toEqual({ type: 'SET_COUNT', count: 42 })
      expect(msg.payload.timestamp).toBeDefined()
      expect(msg.payload.state).toBeUndefined()
    }
  })

  it('returns the result of the original dispatch', () => {
    const store = createTestStore(transport, {})
    const action = { type: 'SET_USER', user: 'Alice' }
    const result = store.dispatch(action)

    expect(result).toBe(action)
  })

  it('sends full_state message on connect', () => {
    createTestStore(transport, { initial: 'data' })

    transport.simulateConnect()

    const fullStateMsg = transport.sentMessages.find((m) => m.type === 'full_state')
    expect(fullStateMsg).toBeDefined()
    if (fullStateMsg && fullStateMsg.type === 'full_state') {
      expect(fullStateMsg.payload.state).toEqual({ initial: 'data' })
      expect(fullStateMsg.payload.timestamp).toBeDefined()
    }
  })

  it('sends full_state reflecting latest state on connect', async () => {
    const store = createTestStore(transport, { count: 0 })

    store.dispatch({ type: 'SET_COUNT', count: 100 })
    await flush()
    transport.sentMessages.length = 0

    transport.simulateConnect()

    const fullStateMsg = transport.sentMessages.find((m) => m.type === 'full_state')
    expect(fullStateMsg).toBeDefined()
    if (fullStateMsg && fullStateMsg.type === 'full_state') {
      expect(fullStateMsg.payload.state).toEqual({ count: 100 })
    }
  })

  it('catches errors in transport.send during dispatch without crashing', async () => {
    const throwingTransport = new MockTransport()

    const enhancer = createReduxEnhancer(
      throwingTransport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced(
      (state: Record<string, unknown>, action: { type: string }) => {
        if (action.type === 'INC') return { ...state, n: ((state.n as number) || 0) + 1 }
        return state
      },
      { n: 0 },
    )

    // Make send throw AFTER store creation
    throwingTransport.send = () => {
      throw new Error('WebSocket broken')
    }

    expect(() => store.dispatch({ type: 'INC' })).not.toThrow()
    await flush()

    expect(store.getState()).toEqual({ n: 1 })
  })

  it('catches errors in onConnect handler without crashing', () => {
    const throwingTransport = new MockTransport()
    const originalOnConnect = throwingTransport.onConnect.bind(throwingTransport)

    throwingTransport.onConnect = (handler: () => void) => {
      return originalOnConnect(handler)
    }

    createTestStore(throwingTransport, { x: 1 })

    throwingTransport.send = () => {
      throw new Error('Send failed on connect')
    }

    expect(() => throwingTransport.simulateConnect()).not.toThrow()
  })

  it('returns a store with working getState', () => {
    const store = createTestStore(transport, { hello: 'world' })
    expect(store.getState()).toEqual({ hello: 'world' })
  })

  it('sends correct action.type even for multiple dispatches', async () => {
    const store = createTestStore(transport, { count: 0, user: undefined })
    store.dispatch({ type: 'SET_COUNT', count: 1 })
    store.dispatch({ type: 'SET_USER', user: 'Dan' })
    store.dispatch({ type: 'NOOP' })
    await flush()

    expect(transport.sentMessages).toHaveLength(3)
    expect(transport.sentMessages.map((m) => m.type === 'action' && m.payload.type)).toEqual([
      'SET_COUNT',
      'SET_USER',
      'NOOP',
    ])
  })

  it('includes timestamp as a valid ISO string in action messages', async () => {
    const store = createTestStore(transport, {})
    store.dispatch({ type: 'SET_USER', user: 'test' })
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      const parsed = new Date(msg.payload.timestamp)
      expect(parsed.getTime()).not.toBeNaN()
    }
  })

  it('includes timestamp as a valid ISO string in full_state messages', () => {
    createTestStore(transport, { a: 1 })
    transport.simulateConnect()

    const msg = transport.sentMessages.find((m) => m.type === 'full_state')!
    if (msg.type === 'full_state') {
      const parsed = new Date(msg.payload.timestamp)
      expect(parsed.getTime()).not.toBeNaN()
    }
  })

  it('passes reducer and preloadedState through to the underlying createStore', async () => {
    const customReducer = jest.fn((state: Record<string, unknown>, action: { type: string }) => {
      if (action.type === 'ADD') return { ...state, added: true }
      return state
    })
    const preloaded = { pre: 'loaded' }

    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced(customReducer, preloaded)

    expect(store.getState()).toEqual({ pre: 'loaded' })

    store.dispatch({ type: 'ADD' })
    await flush()
    expect(customReducer).toHaveBeenCalled()
    expect(store.getState()).toEqual({ pre: 'loaded', added: true })
  })

  it('works correctly as a store enhancer (double-wrapping createStore)', () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )

    const enhancedCreateStore = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    expect(typeof enhancedCreateStore).toBe('function')

    const store = enhancedCreateStore((state) => state, { test: true })

    expect(store.getState()).toEqual({ test: true })
    expect(typeof store.dispatch).toBe('function')
  })

  it('handles action without a type gracefully (falls back to String(action))', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced((state: Record<string, unknown>) => state, {})

    ;(store.dispatch as (a: unknown) => unknown)({ notType: 'oops' } as unknown)
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      expect(msg.payload.type).toBe('[object Object]')
    }
  })

  it('does not send stateDiff when dispatch results in no state change', async () => {
    const store = createTestStore(transport, { stable: true })
    store.dispatch({ type: 'NOOP' })
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff).toBeUndefined()
      expect(msg.payload.type).toBe('NOOP')
      expect(msg.payload.state).toBeUndefined()
    }
  })

  it('catches errors if getState throws during onConnect', () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )

    const brokenStore = {
      getState: () => ({ ok: true }) as Record<string, unknown>,
      dispatch: (a: { type: string }) => a,
    }

    const mockCreateStore = jest.fn(() => brokenStore)
    const enhanced = enhancer(mockCreateStore as never) as typeof fakeCreateStore
    enhanced(null as never, null as never)

    brokenStore.getState = () => {
      throw new Error('getState exploded')
    }

    expect(() => transport.simulateConnect()).not.toThrow()

    const fullStateMsg = transport.sentMessages.find((m) => m.type === 'full_state')
    expect(fullStateMsg).toBeUndefined()
  })

  it('sends throttled full_state after dispatch', async () => {
    const store = createTestStore(transport, { count: 0 })
    store.dispatch({ type: 'SET_COUNT', count: 1 })
    await flush()

    jest.advanceTimersByTime(2_500)
    await flush()

    const fullState = transport.sentMessages.find((m) => m.type === 'full_state')
    expect(fullState).toBeDefined()
    if (fullState?.type === 'full_state') {
      expect(fullState.payload.state).toEqual({ count: 1 })
    }
  })

  it('scheduleFullState debounces multiple rapid dispatches', async () => {
    const store = createTestStore(transport, { count: 0 })
    store.dispatch({ type: 'SET_COUNT', count: 1 })
    await flush()
    store.dispatch({ type: 'SET_COUNT', count: 2 })
    await flush()
    store.dispatch({ type: 'SET_COUNT', count: 3 })
    await flush()

    jest.advanceTimersByTime(2_500)
    await flush()

    const fullStateMsgs = transport.sentMessages.filter((m) => m.type === 'full_state')
    // Only one throttled full_state (not three)
    expect(fullStateMsgs).toHaveLength(1)
    if (fullStateMsgs[0]?.type === 'full_state') {
      expect(fullStateMsgs[0].payload.state).toEqual({ count: 3 })
    }
  })

  it('does not include full state in action messages (perf optimization)', async () => {
    const store = createTestStore(transport, { big: 'data' })
    store.dispatch({ type: 'SET_COUNT', count: 1 })
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      expect(msg.payload.state).toBeUndefined()
    }
  })

  it('truncates large diff values', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore

    const largeValue = 'x'.repeat(20_000)
    const store = enhanced((state: Record<string, unknown>, action: { type: string }) => {
      if (action.type === 'SET_BIG') return { ...state, big: largeValue }
      return state
    }, {})

    store.dispatch({ type: 'SET_BIG' })
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff!.added.big).toContain('too large')
    }
  })

  it('truncates large array diff values', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore

    const largeArray = Array.from({ length: 5_000 }, (_, i) => ({ id: i, value: 'x'.repeat(10) }))
    const store = enhanced((state: Record<string, unknown>, action: { type: string }) => {
      if (action.type === 'SET_ARR') return { ...state, arr: largeArray }
      return state
    }, {})

    store.dispatch({ type: 'SET_ARR' })
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      expect(msg.payload.stateDiff!.added.arr).toContain('too large')
    }
  })

  it('truncates large action payloads', async () => {
    const enhancer = createReduxEnhancer(
      transport as unknown as Parameters<typeof createReduxEnhancer>[0],
    )
    const enhanced = enhancer(fakeCreateStore as never) as typeof fakeCreateStore
    const store = enhanced((state: Record<string, unknown>) => state, {})

    const bigAction = { type: 'BIG', data: 'y'.repeat(60_000) }
    store.dispatch(bigAction)
    await flush()

    const msg = transport.sentMessages[0]
    if (msg.type === 'action') {
      expect(typeof msg.payload.action).toBe('string')
      expect(msg.payload.action).toContain('too large')
    }
  })
})

// ── MockTransport unit tests ─────────────────────────────────────────

describe('MockTransport', () => {
  it('records sent messages', () => {
    const t = new MockTransport()
    t.send({ type: 'action', payload: { type: 'TEST', timestamp: '' } } as AppToServerMessage)
    expect(t.sentMessages).toHaveLength(1)
  })

  it('simulateMessage calls all registered handlers', () => {
    const t = new MockTransport()
    const handler1 = jest.fn()
    const handler2 = jest.fn()
    t.onMessage(handler1)
    t.onMessage(handler2)

    t.simulateMessage({ type: 'snapshot' })

    expect(handler1).toHaveBeenCalledWith({ type: 'snapshot' })
    expect(handler2).toHaveBeenCalledWith({ type: 'snapshot' })
  })

  it('simulateConnect calls all registered connect handlers', () => {
    const t = new MockTransport()
    const handler = jest.fn()
    t.onConnect(handler)

    t.simulateConnect()
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('onMessage returns unsubscribe function', () => {
    const t = new MockTransport()
    const handler = jest.fn()
    const unsub = t.onMessage(handler)

    unsub()
    t.simulateMessage({ type: 'snapshot' })
    expect(handler).not.toHaveBeenCalled()
  })

  it('onConnect returns unsubscribe function', () => {
    const t = new MockTransport()
    const handler = jest.fn()
    const unsub = t.onConnect(handler)

    unsub()
    t.simulateConnect()
    expect(handler).not.toHaveBeenCalled()
  })

  it('destroy is a no-op that does not throw', () => {
    const t = new MockTransport()
    expect(() => t.destroy()).not.toThrow()
  })
})

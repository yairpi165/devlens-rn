;(global as { __DEV__?: boolean }).__DEV__ = true

jest.mock('../plugins/consolePlugin', () => ({ installConsolePlugin: jest.fn(() => jest.fn()) }))
jest.mock('../plugins/networkPlugin', () => ({ installNetworkPlugin: jest.fn(() => jest.fn()) }))
jest.mock('../plugins/mmkvPlugin', () => ({
  installMMKVPlugin: jest.fn((_t: unknown, cb: () => void) => cb?.()),
}))
jest.mock('../plugins/reduxPlugin', () => ({ createReduxEnhancer: jest.fn(() => jest.fn()) }))
jest.mock('../plugins/sagaPlugin', () => ({ createSagaMonitor: jest.fn(() => ({})) }))
jest.mock('../plugins/navigationPlugin', () => ({
  installNavigationPlugin: jest.fn(() => jest.fn()),
}))
jest.mock(
  'react-native/Libraries/NativeModules/specs/NativeSourceCode',
  () => ({
    default: { getConstants: () => ({ scriptURL: undefined }) },
  }),
  { virtual: true },
)

class MockWebSocket {
  static instances: MockWebSocket[] = []
  static reset(): void {
    MockWebSocket.instances = []
  }

  url: string
  readyState = 0
  onopen: ((event: unknown) => void) | null = null
  onclose: ((event: unknown) => void) | null = null
  onmessage: ((event: unknown) => void) | null = null
  onerror: ((event: unknown) => void) | null = null
  send = jest.fn()
  close = jest.fn(() => {
    this.readyState = 3
    this.onclose?.({})
  })

  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }
}

;(global as unknown as { WebSocket: typeof MockWebSocket }).WebSocket = MockWebSocket

describe('initDevTools + connectDevTools host handling', () => {
  beforeEach(() => {
    jest.resetModules()
    MockWebSocket.reset()
  })

  afterEach(async () => {
    const rn = (await import('react-native')) as unknown as {
      NativeModules: { SourceCode: { scriptURL: string | undefined } }
    }
    rn.NativeModules.SourceCode.scriptURL = undefined
  })

  it('connectDevTools with a different host replaces the early transport', async () => {
    const bridge = await import('../index')

    bridge.initDevTools({ port: 8766 }) // no host → default (localhost on iOS mock)
    expect(MockWebSocket.instances[0].url).toBe('ws://localhost:8766/bridge')

    bridge.connectDevTools({ port: 8766, host: '192.168.1.42', getState: () => ({}) })

    // A new WS is created with the explicit host
    expect(MockWebSocket.instances.length).toBe(2)
    expect(MockWebSocket.instances[1].url).toBe('ws://192.168.1.42:8766/bridge')
    // Original early WS was torn down
    expect(MockWebSocket.instances[0].close).toHaveBeenCalled()

    bridge.connectDevTools({}).disconnect()
  })

  it('connectDevTools reuses the early transport when host matches', async () => {
    const bridge = await import('../index')

    bridge.initDevTools({ port: 8766, host: '192.168.1.42' })
    expect(MockWebSocket.instances.length).toBe(1)

    bridge.connectDevTools({ port: 8766, host: '192.168.1.42', getState: () => ({}) })

    expect(MockWebSocket.instances.length).toBe(1)
    bridge.connectDevTools({}).disconnect()
  })

  it('connectDevTools without host reuses the early transport', async () => {
    const bridge = await import('../index')

    bridge.initDevTools({ port: 8766, host: '192.168.1.42' })
    expect(MockWebSocket.instances.length).toBe(1)

    bridge.connectDevTools({ port: 8766, getState: () => ({}) })

    expect(MockWebSocket.instances.length).toBe(1)
    bridge.connectDevTools({}).disconnect()
  })

  it('trackNavigation installs the navigation plugin', async () => {
    const bridge = await import('../index')
    const instance = bridge.connectDevTools({ port: 8766, getState: () => ({}) })

    const mockNavRef = { current: null, isReady: () => false } as never
    instance.trackNavigation(mockNavRef)
    instance.trackNavigation(mockNavRef)

    instance.disconnect()
  })

  it('disconnect tears down transport and resets state', async () => {
    const bridge = await import('../index')
    bridge.initDevTools({ port: 8766 })
    const instance = bridge.connectDevTools({ port: 8766, getState: () => ({}) })

    expect(MockWebSocket.instances.length).toBe(1)
    instance.disconnect()

    expect(MockWebSocket.instances[0].close).toHaveBeenCalled()

    const instance2 = bridge.connectDevTools({ port: 8766, getState: () => ({}) })
    expect(MockWebSocket.instances.length).toBe(2)
    instance2.disconnect()
  })

  it('returns no-op instance when __DEV__ is false', async () => {
    ;(global as { __DEV__?: boolean }).__DEV__ = false
    try {
      const bridge = await import('../index')

      bridge.initDevTools({ port: 8766 })
      expect(MockWebSocket.instances.length).toBe(0)

      const instance = bridge.connectDevTools({ port: 8766, getState: () => ({}) })
      expect(MockWebSocket.instances.length).toBe(0)

      const result = (instance.enhancer as (x: unknown) => unknown)((x: unknown) => x)
      expect(typeof result).toBe('function')
      instance.trackNavigation({} as never)
      instance.disconnect()
    } finally {
      ;(global as { __DEV__?: boolean }).__DEV__ = true
    }
  })

  it('wrapAnalytics is a passthrough in the no-op (__DEV__ === false) path', async () => {
    ;(global as { __DEV__?: boolean }).__DEV__ = false
    try {
      const bridge = await import('../index')
      const instance = bridge.connectDevTools({ port: 8766, getState: () => ({}) })

      // No WebSocket should have been created
      expect(MockWebSocket.instances.length).toBe(0)

      const originalFn = jest.fn()
      const wrapped = instance.wrapAnalytics(originalFn)

      // The returned function must be the original (identity passthrough)
      expect(wrapped).toBe(originalFn)

      // Calling the wrapped function calls originalFn and never opens a socket
      wrapped('SomeEvent', { key: 'value' })
      expect(originalFn).toHaveBeenCalledWith('SomeEvent', { key: 'value' })
      expect(MockWebSocket.instances.length).toBe(0)
    } finally {
      ;(global as { __DEV__?: boolean }).__DEV__ = true
    }
  })

  it('initDevTools is a no-op when connectDevTools already ran', async () => {
    const bridge = await import('../index')
    const instance = bridge.connectDevTools({ port: 8766, getState: () => ({}) })
    expect(MockWebSocket.instances.length).toBe(1)

    bridge.initDevTools({ port: 8766 })
    expect(MockWebSocket.instances.length).toBe(1)

    instance.disconnect()
  })

  it('connectDevTools with different port replaces early transport', async () => {
    const bridge = await import('../index')
    bridge.initDevTools({ port: 8766 })
    expect(MockWebSocket.instances[0].url).toBe('ws://localhost:8766/bridge')

    bridge.connectDevTools({ port: 9999, getState: () => ({}) })
    expect(MockWebSocket.instances.length).toBe(2)
    expect(MockWebSocket.instances[1].url).toBe('ws://localhost:9999/bridge')

    bridge.connectDevTools({}).disconnect()
  })

  it('works with default arguments (no options)', async () => {
    const bridge = await import('../index')
    bridge.initDevTools()
    const instance = bridge.connectDevTools()
    expect(MockWebSocket.instances.length).toBe(1)
    instance.disconnect()
  })
})

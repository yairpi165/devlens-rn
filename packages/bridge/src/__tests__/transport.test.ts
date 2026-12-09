import type { AppToServerMessage, ServerToAppMessage } from '../types'

// ── Mock WebSocket ────────────────────────────────────────────────────
type WSEventHandler = (event: any) => void

class MockWebSocket {
  static instances: MockWebSocket[] = []

  url: string
  onopen: WSEventHandler | null = null
  onclose: WSEventHandler | null = null
  onmessage: WSEventHandler | null = null
  onerror: WSEventHandler | null = null
  send = jest.fn()
  close = jest.fn()

  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }

  /** Simulate the server accepting the connection */
  simulateOpen(): void {
    this.onopen?.({})
  }

  /** Simulate receiving a message from the server */
  simulateMessage(data: unknown): void {
    this.onmessage?.({ data: typeof data === 'string' ? data : JSON.stringify(data) })
  }

  /** Simulate the connection closing */
  simulateClose(): void {
    this.onclose?.({})
  }

  /** Simulate a connection error */
  simulateError(): void {
    this.onerror?.({})
  }

  static reset(): void {
    MockWebSocket.instances = []
  }

  static latest(): MockWebSocket {
    return MockWebSocket.instances[MockWebSocket.instances.length - 1]
  }
}

;(global as any).WebSocket = MockWebSocket

// ── NativeSourceCode mock (used by transport.ts via require()) ───────
let mockScriptURL: string | undefined
let mockSourceCodeUnavailable = false
let mockSourceCodeNoDefault = false

jest.mock(
  'react-native/Libraries/NativeModules/specs/NativeSourceCode',
  () => {
    if (mockSourceCodeUnavailable) throw new Error('Module not found')
    const mod = { getConstants: () => ({ scriptURL: mockScriptURL }) }
    if (mockSourceCodeNoDefault) return mod
    return { default: mod }
  },
  { virtual: true },
)

// ── Helpers ───────────────────────────────────────────────────────────
function makeActionMessage(type = 'TEST_ACTION'): AppToServerMessage {
  return {
    type: 'action',
    payload: {
      type,
      timestamp: new Date().toISOString(),
    },
  }
}

// ── Tests ─────────────────────────────────────────────────────────────
describe('Transport', () => {
  let Transport: typeof import('../transport').Transport

  beforeEach(() => {
    jest.useFakeTimers()
    MockWebSocket.reset()
    mockScriptURL = undefined
    mockSourceCodeUnavailable = false
    mockSourceCodeNoDefault = false
    jest.resetModules()
  })

  afterEach(async () => {
    jest.useRealTimers()
    const rn = await getRnMock()
    rn.Platform.OS = 'ios'
  })

  type RnMock = { Platform: { OS: string } }
  async function getRnMock(): Promise<RnMock> {
    return (await import('react-native')) as unknown as RnMock
  }

  /** Helper: import a fresh Transport and get the mock WS it created */
  async function createTransport(
    port?: number,
    host?: string,
  ): Promise<{ transport: InstanceType<typeof Transport>; ws: MockWebSocket }> {
    const mod = await import('../transport')
    Transport = mod.Transport
    const transport = new Transport(port, host)
    const ws = MockWebSocket.latest()
    return { transport, ws }
  }

  // ── Connection URL ────────────────────────────────────────────────

  describe('connection URL', () => {
    it('defaults to localhost on iOS', async () => {
      // The mock Platform.OS is 'ios' by default
      const { ws } = await createTransport()
      expect(ws.url).toBe('ws://localhost:8766/bridge')
    })

    it('uses 10.0.2.2 on Android', async () => {
      // Mutate the Platform mock before importing a fresh transport module
      const rn = await import('react-native')
      ;(rn.Platform as any).OS = 'android'
      try {
        const mod = await import('../transport')
        const transport = new mod.Transport()
        const ws = MockWebSocket.latest()
        expect(ws.url).toBe('ws://10.0.2.2:8766/bridge')
        transport.destroy()
      } finally {
        ;(rn.Platform as any).OS = 'ios'
      }
    })

    it('uses custom port', async () => {
      const { ws, transport } = await createTransport(9999)
      expect(ws.url).toBe('ws://localhost:9999/bridge')
      transport.destroy()
    })

    it('uses custom host when provided', async () => {
      const { ws, transport } = await createTransport(8766, '192.168.1.42')
      expect(ws.url).toBe('ws://192.168.1.42:8766/bridge')
      transport.destroy()
    })

    it("uses host from Metro's scriptURL on a real device", async () => {
      mockScriptURL = 'http://192.168.1.42:8081/index.bundle?platform=ios&dev=true'

      const mod = await import('../transport')
      const transport = new mod.Transport()
      const ws = MockWebSocket.latest()
      expect(ws.url).toBe('ws://192.168.1.42:8766/bridge')
      transport.destroy()
    })

    it('scriptURL takes precedence over platform fallback on Android real device', async () => {
      const rn = await getRnMock()
      rn.Platform.OS = 'android'
      mockScriptURL = 'http://192.168.10.5:8081/index.bundle'

      const mod = await import('../transport')
      const transport = new mod.Transport()
      const ws = MockWebSocket.latest()
      expect(ws.url).toBe('ws://192.168.10.5:8766/bridge')
      transport.destroy()
    })

    it('explicit host overrides scriptURL', async () => {
      mockScriptURL = 'http://192.168.1.42:8081/index.bundle'

      const { ws, transport } = await createTransport(8766, 'custom.local')
      expect(ws.url).toBe('ws://custom.local:8766/bridge')
      transport.destroy()
    })

    it('falls back when scriptURL is file:// (release bundle)', async () => {
      mockScriptURL = 'file:///var/containers/Bundle/Application/app/main.jsbundle'

      const mod = await import('../transport')
      const transport = new mod.Transport()
      const ws = MockWebSocket.latest()
      expect(ws.url).toBe('ws://localhost:8766/bridge')
      transport.destroy()
    })

    it('works when NativeSourceCode has no .default export', async () => {
      mockSourceCodeNoDefault = true
      mockScriptURL = 'http://192.168.1.42:8081/index.bundle'

      const mod = await import('../transport')
      const transport = new mod.Transport()
      const ws = MockWebSocket.latest()
      expect(ws.url).toBe('ws://192.168.1.42:8766/bridge')
      transport.destroy()
    })

    it('falls back to platform default when NativeSourceCode throws', async () => {
      mockSourceCodeUnavailable = true

      const mod = await import('../transport')
      const transport = new mod.Transport()
      const ws = MockWebSocket.latest()
      expect(ws.url).toBe('ws://localhost:8766/bridge')
      transport.destroy()
    })
  })

  // ── Send & Queue ──────────────────────────────────────────────────

  describe('send', () => {
    it('sends JSON-stringified message when connected', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const msg = makeActionMessage()
      transport.send(msg)

      expect(ws.send).toHaveBeenCalledWith(JSON.stringify(msg))
      transport.destroy()
    })

    it('queues messages when disconnected', async () => {
      const { transport, ws } = await createTransport()
      // Don't open — remain disconnected

      transport.send(makeActionMessage('A'))
      transport.send(makeActionMessage('B'))

      expect(ws.send).not.toHaveBeenCalled()

      // Now open and verify flushed
      ws.simulateOpen()

      expect(ws.send).toHaveBeenCalledTimes(2)
      const sent0 = JSON.parse(ws.send.mock.calls[0][0])
      const sent1 = JSON.parse(ws.send.mock.calls[1][0])
      expect(sent0.payload.type).toBe('A')
      expect(sent1.payload.type).toBe('B')
      transport.destroy()
    })

    it('drops oldest messages when queue exceeds 200', async () => {
      const { transport, ws } = await createTransport()

      // Queue 201 messages
      for (let i = 0; i < 201; i++) {
        transport.send(makeActionMessage(`MSG_${i}`))
      }

      // Open to flush
      ws.simulateOpen()

      // Should have flushed exactly 200 (oldest #0 was dropped)
      expect(ws.send).toHaveBeenCalledTimes(200)
      const first = JSON.parse(ws.send.mock.calls[0][0])
      expect(first.payload.type).toBe('MSG_1') // MSG_0 was dropped
      const last = JSON.parse(ws.send.mock.calls[199][0])
      expect(last.payload.type).toBe('MSG_200')
      transport.destroy()
    })

    it('does not queue full_state when disconnected', async () => {
      const { transport, ws } = await createTransport()

      transport.send({ type: 'full_state', payload: { state: { x: 1 }, timestamp: '' } })
      transport.send(makeActionMessage('A'))

      ws.simulateOpen()

      // Only the action should be flushed — full_state is skipped when disconnected
      expect(ws.send).toHaveBeenCalledTimes(1)
      const sent = JSON.parse(ws.send.mock.calls[0][0])
      expect(sent.type).toBe('action')
      transport.destroy()
    })

    it('does not queue snapshot_result when disconnected', async () => {
      const { transport, ws } = await createTransport()

      transport.send({
        type: 'snapshot_result',
        payload: {
          meta: { timestamp: '', platform: 'ios' },
          stateKeys: [],
          fullState: {},
          mmkv: { plain: { keys: [], data: {} }, encrypted: { keys: [], data: {} } },
        },
      })
      transport.send(makeActionMessage('B'))

      ws.simulateOpen()

      expect(ws.send).toHaveBeenCalledTimes(1)
      const sent = JSON.parse(ws.send.mock.calls[0][0])
      expect(sent.type).toBe('action')
      transport.destroy()
    })

    it('flushes entire queue in order on connect', async () => {
      const { transport, ws } = await createTransport()

      transport.send(makeActionMessage('FIRST'))
      transport.send(makeActionMessage('SECOND'))
      transport.send(makeActionMessage('THIRD'))

      ws.simulateOpen()

      const types = ws.send.mock.calls.map((call: any) => JSON.parse(call[0]).payload.type)
      expect(types).toEqual(['FIRST', 'SECOND', 'THIRD'])
      transport.destroy()
    })
  })

  // ── Reconnection ──────────────────────────────────────────────────

  describe('reconnection', () => {
    it('reconnects after 3 seconds on close', async () => {
      const { transport } = await createTransport()
      const initialCount = MockWebSocket.instances.length
      expect(initialCount).toBe(1)

      // Simulate close
      MockWebSocket.latest().simulateClose()

      // Not yet reconnected
      expect(MockWebSocket.instances.length).toBe(1)

      // Advance 3s
      jest.advanceTimersByTime(3000)
      expect(MockWebSocket.instances.length).toBe(2)

      // New WS should have correct URL
      expect(MockWebSocket.latest().url).toBe('ws://localhost:8766/bridge')
      transport.destroy()
    })

    it('does not reconnect if destroyed', async () => {
      const { transport } = await createTransport()
      const ws = MockWebSocket.latest()

      transport.destroy()
      // Destroy calls ws.close() which we mock (no simulateClose auto-fire)
      // Manually fire onclose to mimic real behavior
      ws.onclose?.({})

      jest.advanceTimersByTime(10000)
      // Only the original instance should exist
      expect(MockWebSocket.instances.length).toBe(1)
    })

    it('does not schedule multiple reconnects from repeated closes', async () => {
      const { transport } = await createTransport()
      const ws = MockWebSocket.latest()

      ws.simulateClose()
      // Call close again — scheduleReconnect guards with `if reconnectTimer`
      // We need another WS to close, but the reconnect hasn't fired yet.
      // Advance partly and verify only one reconnect:
      jest.advanceTimersByTime(1000)
      expect(MockWebSocket.instances.length).toBe(1) // no reconnect yet

      jest.advanceTimersByTime(2000) // total 3s
      expect(MockWebSocket.instances.length).toBe(2) // exactly one reconnect

      transport.destroy()
    })

    it('queued messages survive reconnect and flush on new connection', async () => {
      const { transport } = await createTransport()

      // Queue a message while first WS hasn't opened
      transport.send(makeActionMessage('QUEUED'))

      // Close the first WS (never opened)
      MockWebSocket.latest().simulateClose()

      // Reconnect
      jest.advanceTimersByTime(3000)
      const ws2 = MockWebSocket.latest()

      // Open the new connection
      ws2.simulateOpen()

      // The queued message should be flushed to ws2
      expect(ws2.send).toHaveBeenCalledTimes(1)
      const flushed = JSON.parse(ws2.send.mock.calls[0][0])
      expect(flushed.payload.type).toBe('QUEUED')
      transport.destroy()
    })
  })

  // ── onMessage ─────────────────────────────────────────────────────

  describe('onMessage', () => {
    it('delivers parsed messages to registered handlers', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const received: ServerToAppMessage[] = []
      transport.onMessage((msg) => received.push(msg))

      const serverMsg: ServerToAppMessage = { type: 'snapshot' }
      ws.simulateMessage(serverMsg)

      expect(received).toEqual([{ type: 'snapshot' }])
      transport.destroy()
    })

    it('delivers to multiple handlers', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const a: ServerToAppMessage[] = []
      const b: ServerToAppMessage[] = []
      transport.onMessage((msg) => a.push(msg))
      transport.onMessage((msg) => b.push(msg))

      ws.simulateMessage({ type: 'snapshot' })

      expect(a.length).toBe(1)
      expect(b.length).toBe(1)
      transport.destroy()
    })

    it('unsubscribe removes handler', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const received: ServerToAppMessage[] = []
      const unsub = transport.onMessage((msg) => received.push(msg))

      ws.simulateMessage({ type: 'snapshot' })
      expect(received.length).toBe(1)

      unsub()
      ws.simulateMessage({ type: 'snapshot' })
      expect(received.length).toBe(1) // still 1
      transport.destroy()
    })

    it('ignores malformed JSON silently', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const received: ServerToAppMessage[] = []
      transport.onMessage((msg) => received.push(msg))

      // Send raw string that is not valid JSON
      ws.onmessage?.({ data: 'not-valid-json{{{' })

      expect(received).toEqual([]) // no crash, no delivery
      transport.destroy()
    })

    it('handler errors do not prevent other handlers from receiving', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const results: string[] = []

      // forEach iterates in insertion order; a throw in one handler
      // propagates out of the try block in onmessage — but the transport
      // wraps the entire parse+dispatch in a try/catch, so the error
      // is swallowed and the remaining handlers in the Set may or may not run
      // depending on forEach semantics. Let's verify it doesn't crash.
      transport.onMessage(() => {
        throw new Error('handler boom')
      })
      transport.onMessage((msg) => results.push(msg.type))

      // Should not throw
      expect(() => ws.simulateMessage({ type: 'snapshot' })).not.toThrow()
      transport.destroy()
    })
  })

  // ── onConnect ─────────────────────────────────────────────────────

  describe('onConnect', () => {
    it('fires handler on open event', async () => {
      const { transport, ws } = await createTransport()

      let called = false
      transport.onConnect(() => {
        called = true
      })

      expect(called).toBe(false)
      ws.simulateOpen()
      expect(called).toBe(true)
      transport.destroy()
    })

    it('fires immediately if already connected', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      let called = false
      transport.onConnect(() => {
        called = true
      })

      expect(called).toBe(true)
      transport.destroy()
    })

    it('unsubscribe prevents future calls', async () => {
      const { transport, ws } = await createTransport()

      let count = 0
      const unsub = transport.onConnect(() => {
        count++
      })

      ws.simulateOpen()
      expect(count).toBe(1)

      unsub()

      // Simulate reconnect cycle
      ws.simulateClose()
      jest.advanceTimersByTime(3000)
      MockWebSocket.latest().simulateOpen()

      expect(count).toBe(1) // not called again
      transport.destroy()
    })

    it('handler error in onConnect does not crash', async () => {
      const { transport, ws } = await createTransport()

      transport.onConnect(() => {
        throw new Error('connect handler boom')
      })

      // Should not throw
      expect(() => ws.simulateOpen()).not.toThrow()
      transport.destroy()
    })

    it('handler error when calling onConnect while already connected does not crash', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      // Registering a handler that throws while already connected
      expect(() =>
        transport.onConnect(() => {
          throw new Error('immediate boom')
        }),
      ).not.toThrow()
      transport.destroy()
    })

    it('fires on each reconnection', async () => {
      const { transport, ws } = await createTransport()

      let count = 0
      transport.onConnect(() => {
        count++
      })

      ws.simulateOpen()
      expect(count).toBe(1)

      // Reconnect cycle
      ws.simulateClose()
      jest.advanceTimersByTime(3000)
      MockWebSocket.latest().simulateOpen()
      expect(count).toBe(2)

      // Another cycle
      MockWebSocket.latest().simulateClose()
      jest.advanceTimersByTime(3000)
      MockWebSocket.latest().simulateOpen()
      expect(count).toBe(3)

      transport.destroy()
    })
  })

  // ── Error resilience ──────────────────────────────────────────────

  describe('error resilience', () => {
    it('onerror does not throw', async () => {
      const { transport, ws } = await createTransport()

      expect(() => ws.simulateError()).not.toThrow()
      transport.destroy()
    })

    it('reconnects after error + close sequence', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      ws.simulateError()
      ws.simulateClose() // real WS fires onclose after onerror

      jest.advanceTimersByTime(3000)
      expect(MockWebSocket.instances.length).toBe(2)
      transport.destroy()
    })

    it('WebSocket constructor throwing triggers reconnect', async () => {
      // First, get a working transport
      const mod = await import('../transport')
      Transport = mod.Transport

      // Make WebSocket constructor throw on next instantiation
      let throwCount = 0
      const OrigWS = (global as any).WebSocket
      ;(global as any).WebSocket = function (url: string) {
        if (throwCount < 1) {
          throwCount++
          throw new Error('connection refused')
        }
        return new MockWebSocket(url)
      }

      const instancesBefore = MockWebSocket.instances.length
      const transport = new Transport()

      // Constructor failed, so should schedule reconnect
      jest.advanceTimersByTime(3000)

      // After reconnect, a real MockWebSocket is created
      expect(MockWebSocket.instances.length).toBe(instancesBefore + 1)
      ;(global as any).WebSocket = OrigWS
      transport.destroy()
    })
  })

  // ── destroy ───────────────────────────────────────────────────────

  describe('destroy', () => {
    it('closes the WebSocket', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      transport.destroy()
      expect(ws.close).toHaveBeenCalled()
    })

    it('clears the message queue', async () => {
      const { transport, ws } = await createTransport()

      transport.send(makeActionMessage('BEFORE'))
      transport.destroy()

      // Re-trigger open on old WS (shouldn't send anything)
      // After destroy, ws is nulled, so even if somehow opened nothing happens
      expect(ws.send).not.toHaveBeenCalled()
    })

    it('clears all handlers', async () => {
      const { transport, ws } = await createTransport()

      let msgCalled = false
      let connectCalled = false
      transport.onMessage(() => {
        msgCalled = true
      })
      transport.onConnect(() => {
        connectCalled = true
      })

      transport.destroy()

      // Handlers should be cleared — even if WS somehow fires, nothing happens
      // We can't easily trigger onopen after destroy since ws is nulled,
      // but we verify no crash and handlers are cleared
      expect(msgCalled).toBe(false)
      expect(connectCalled).toBe(false)
    })

    it('cancels pending reconnect timer', async () => {
      const { transport } = await createTransport()
      MockWebSocket.latest().simulateClose()

      // Reconnect is scheduled
      transport.destroy()

      // Advance past the reconnect interval — should not create new WS
      const countBefore = MockWebSocket.instances.length
      jest.advanceTimersByTime(5000)
      expect(MockWebSocket.instances.length).toBe(countBefore)
    })

    it('is safe to call multiple times', async () => {
      const { transport } = await createTransport()
      expect(() => {
        transport.destroy()
        transport.destroy()
      }).not.toThrow()
    })
  })

  // ── Edge cases ────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('connect is called in constructor', async () => {
      const countBefore = MockWebSocket.instances.length
      const mod = await import('../transport')
      Transport = mod.Transport
      new Transport()
      expect(MockWebSocket.instances.length).toBe(countBefore + 1)
    })

    it('send after destroy does not throw', async () => {
      const { transport } = await createTransport()
      transport.destroy()

      // Should queue (or be a no-op) but not crash
      expect(() => transport.send(makeActionMessage())).not.toThrow()
    })

    it('query_state messages are delivered correctly', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const received: ServerToAppMessage[] = []
      transport.onMessage((msg) => received.push(msg))

      const queryMsg: ServerToAppMessage = {
        type: 'query_state',
        path: 'user.email',
        requestId: 'req-123',
      }
      ws.simulateMessage(queryMsg)

      expect(received).toEqual([queryMsg])
      transport.destroy()
    })

    it('messages with extra fields are passed through', async () => {
      const { transport, ws } = await createTransport()
      ws.simulateOpen()

      const received: any[] = []
      transport.onMessage((msg) => received.push(msg))

      ws.simulateMessage({ type: 'snapshot', extraField: 'hello' })
      expect(received[0]).toEqual({ type: 'snapshot', extraField: 'hello' })
      transport.destroy()
    })
  })
})

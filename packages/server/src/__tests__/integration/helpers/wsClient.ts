/**
 * Integration test helper: real WebSocket clients using the `ws` package.
 *
 * TestBridgeClient  — connects to /bridge  (simulates the RN app)
 * TestDashboardClient — connects to /dashboard (simulates a browser dashboard)
 *
 * Both clients collect every received message in a `received` array and
 * provide a `waitForMessage(type)` helper that resolves when a message of
 * the specified type arrives.
 */

import WebSocket from 'ws'

export type ParsedMessage = {
  type: string
  payload?: unknown
  [key: string]: unknown
}

// ── Internal helpers ───────────────────────────────────────────────────

function parseMessage(data: WebSocket.Data): ParsedMessage {
  const str = typeof data === 'string' ? data : data.toString()
  return JSON.parse(str) as ParsedMessage
}

type MessageWaiter = {
  type: string
  resolve: (msg: ParsedMessage) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
}

// ── TestBridgeClient ───────────────────────────────────────────────────

export class TestBridgeClient {
  readonly ws: WebSocket
  readonly received: ParsedMessage[] = []

  private waiters: MessageWaiter[] = []

  private constructor(ws: WebSocket) {
    this.ws = ws
    ws.on('message', (data) => {
      try {
        const msg = parseMessage(data)
        this.received.push(msg)
        this.resolveWaiters(msg)
      } catch {
        // ignore unparseable messages
      }
    })
  }

  /**
   * Connect to the bridge endpoint and wait for the WebSocket to open.
   */
  static async connect(port: number): Promise<TestBridgeClient> {
    const ws = new WebSocket(`ws://localhost:${port}/bridge`)

    await new Promise<void>((resolve, reject) => {
      ws.once('open', resolve)
      ws.once('error', reject)
    })

    return new TestBridgeClient(ws)
  }

  /**
   * Send a JSON message to the server (as the bridge/app would).
   */
  send(message: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(message))
  }

  /**
   * Returns a promise that resolves when a message with the given `type` arrives.
   * Checks already-received messages first. Times out after `timeout` ms.
   */
  waitForMessage(type: string, timeout = 2000): Promise<ParsedMessage> {
    // Check if already received
    const existing = this.received.find((m) => m.type === type)
    if (existing) {
      return Promise.resolve(existing)
    }

    return new Promise<ParsedMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.resolve !== resolve)
        reject(new Error(`Timed out waiting for message type "${type}" after ${timeout}ms`))
      }, timeout)

      this.waiters.push({ type, resolve, reject, timer })
    })
  }

  /**
   * Close the WebSocket and wait for the close event.
   */
  async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      return
    }

    // Clean up any pending waiters
    for (const waiter of this.waiters) {
      clearTimeout(waiter.timer)
    }
    this.waiters = []

    await new Promise<void>((resolve) => {
      this.ws.once('close', () => resolve())
      this.ws.close()
    })
  }

  private resolveWaiters(msg: ParsedMessage): void {
    const matching = this.waiters.filter((w) => w.type === msg.type)
    this.waiters = this.waiters.filter((w) => w.type !== msg.type)
    for (const waiter of matching) {
      clearTimeout(waiter.timer)
      waiter.resolve(msg)
    }
  }
}

// ── TestDashboardClient ────────────────────────────────────────────────

export class TestDashboardClient {
  readonly ws: WebSocket

  /** The init message payload received on connect. */
  initPayload: ParsedMessage['payload'] | null

  /** Messages received AFTER the init message. */
  readonly received: ParsedMessage[] = []

  private waiters: MessageWaiter[] = []

  private initPromise: Promise<void>
  private initResolve!: () => void

  private constructor(ws: WebSocket) {
    this.ws = ws
    this.initPayload = null
    this.initPromise = new Promise<void>((resolve) => {
      this.initResolve = resolve
    })

    ws.on('message', (data) => {
      try {
        const msg = parseMessage(data)
        if (msg.type === 'init' && !this.initPayload) {
          this.initPayload = msg.payload
          this.initResolve()
          return
        }
        this.received.push(msg)
        this.resolveWaiters(msg)
      } catch {
        // ignore unparseable messages
      }
    })
  }

  /**
   * Connect to the dashboard endpoint, wait for open, then wait for the
   * `init` message that the server sends on every dashboard connection.
   */
  static async connect(port: number): Promise<TestDashboardClient> {
    const ws = new WebSocket(`ws://localhost:${port}/dashboard`)

    // Create client FIRST so message listener is registered before open
    const client = new TestDashboardClient(ws)

    await new Promise<void>((resolve, reject) => {
      ws.once('open', resolve)
      ws.once('error', reject)
    })

    await client.initPromise

    return client
  }

  /**
   * Send a JSON message to the server (as the dashboard would).
   */
  send(message: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(message))
  }

  /**
   * Returns a promise that resolves when a message with the given `type` arrives
   * (only checks messages received AFTER init). Times out after `timeout` ms.
   */
  waitForMessage(type: string, timeout = 2000): Promise<ParsedMessage> {
    // Check if already received (post-init)
    const existing = this.received.find((m) => m.type === type)
    if (existing) {
      return Promise.resolve(existing)
    }

    return new Promise<ParsedMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.resolve !== resolve)
        reject(new Error(`Timed out waiting for message type "${type}" after ${timeout}ms`))
      }, timeout)

      this.waiters.push({ type, resolve, reject, timer })
    })
  }

  /**
   * Close the WebSocket and wait for the close event.
   */
  async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      return
    }

    // Clean up any pending waiters
    for (const waiter of this.waiters) {
      clearTimeout(waiter.timer)
    }
    this.waiters = []

    await new Promise<void>((resolve) => {
      this.ws.once('close', () => resolve())
      this.ws.close()
    })
  }

  private resolveWaiters(msg: ParsedMessage): void {
    const matching = this.waiters.filter((w) => w.type === msg.type)
    this.waiters = this.waiters.filter((w) => w.type !== msg.type)
    for (const waiter of matching) {
      clearTimeout(waiter.timer)
      waiter.resolve(msg)
    }
  }
}

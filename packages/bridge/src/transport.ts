import { Platform } from 'react-native'

import {
  ANDROID_EMULATOR_HOST,
  BRIDGE_WS_PATH,
  DEFAULT_PORT,
  DEV_LOCALHOST,
  MAX_QUEUE_SIZE,
  RECONNECT_INTERVAL,
  SCRIPT_URL_HOST_RE,
} from './constants'
import type { AppToServerMessage, ServerToAppMessage } from './types'

type MessageHandler = (message: ServerToAppMessage) => void

/**
 *
 */
export class Transport {
  private ws: WebSocket | null = null
  private queue: string[] = []
  private connected = false
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private destroyed = false
  private handlers: Set<MessageHandler> = new Set()
  private connectHandlers: Set<() => void> = new Set()
  private url: string
  readonly port: number
  readonly host: string

  /**
   *
   */
  constructor(port: number = DEFAULT_PORT, host?: string) {
    this.port = port
    this.host = host ?? this.getDefaultHost()
    this.url = `ws://${this.host}:${port}${BRIDGE_WS_PATH}`
    this.connect()
  }

  private getDefaultHost(): string {
    const scriptURL = this.resolveScriptURL()
    if (typeof scriptURL === 'string') {
      const match = scriptURL.match(SCRIPT_URL_HOST_RE)
      if (match) return match[1]
    }

    if (Platform.OS === 'android') return ANDROID_EMULATOR_HOST
    return DEV_LOCALHOST
  }

  private resolveScriptURL(): string | undefined {
    // The NativeSourceCode spec uses TurboModuleRegistry internally, which works
    // in both old (bridge) and new (bridgeless) architectures.
    // NativeModules.SourceCode returns {} in bridgeless mode — this bypasses that.
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const NativeSourceCode = require('react-native/Libraries/NativeModules/specs/NativeSourceCode')
      const mod = NativeSourceCode.default ?? NativeSourceCode
      return mod?.getConstants?.()?.scriptURL ?? undefined
    } catch {
      return undefined
    }
  }

  private connect(): void {
    if (this.destroyed) return

    try {
      this.ws = new WebSocket(this.url)

      this.ws.onopen = () => {
        this.connected = true
        this.flushQueue()
        this.connectHandlers.forEach((h) => {
          try {
            h()
          } catch {
            // Never crash the app for dev tools
          }
        })
      }

      this.ws.onmessage = (event: WebSocketMessageEvent) => {
        try {
          const message = JSON.parse(String(event.data)) as ServerToAppMessage
          this.handlers.forEach((handler) => handler(message))
        } catch {
          // Ignore malformed messages
        }
      }

      this.ws.onclose = () => {
        this.connected = false
        this.ws = null
        this.scheduleReconnect()
      }

      this.ws.onerror = () => {
        // onclose will fire after onerror — reconnect is handled there
      }
    } catch {
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, RECONNECT_INTERVAL)
  }

  private flushQueue(): void {
    while (this.queue.length > 0 && this.connected && this.ws) {
      const msg = this.queue.shift()!
      this.ws.send(msg)
    }
  }

  /**
   *
   */
  send(message: AppToServerMessage): void {
    if (!this.connected || !this.ws) {
      if (message.type === 'full_state' || message.type === 'snapshot_result') return
      const serialized = JSON.stringify(message)
      if (this.queue.length >= MAX_QUEUE_SIZE) {
        this.queue.shift()
      }
      this.queue.push(serialized)
      return
    }

    this.ws.send(JSON.stringify(message))
  }

  /**
   *
   */
  onMessage(handler: MessageHandler): () => void {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  /**
   *
   */
  onConnect(handler: () => void): () => void {
    this.connectHandlers.add(handler)
    // If already connected, fire immediately
    if (this.connected) {
      try {
        handler()
      } catch {
        // Never crash the app for dev tools
      }
    }
    return () => this.connectHandlers.delete(handler)
  }

  /**
   *
   */
  destroy(): void {
    this.destroyed = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.handlers.clear()
    this.connectHandlers.clear()
    this.queue = []
  }
}

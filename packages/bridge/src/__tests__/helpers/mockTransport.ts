import type { AppToServerMessage, ServerToAppMessage } from '../../types'

type MessageHandler = (message: ServerToAppMessage) => void
type ConnectHandler = () => void

/**
 * A mock Transport for testing bridge plugins without a real WebSocket.
 *
 * Mirrors the Transport public API:
 *   send(), onMessage(), onConnect(), destroy()
 *
 * Adds test helpers:
 *   sentMessages[]          – every message passed to send()
 *   simulateMessage(msg)    – fire all registered onMessage handlers
 *   simulateConnect()       – fire all registered onConnect handlers
 */
export class MockTransport {
  sentMessages: AppToServerMessage[] = []

  private messageHandlers: Set<MessageHandler> = new Set()
  private connectHandlers: Set<ConnectHandler> = new Set()
  private _shouldThrow = false

  /** Make subsequent send() calls throw (for error-resilience tests). */
  throwOnSend(): void {
    this._shouldThrow = true
  }

  /** Stop throwing on send(). */
  stopThrowing(): void {
    this._shouldThrow = false
  }

  /** Records the message in sentMessages (mirrors Transport.send). */
  send(message: AppToServerMessage): void {
    if (this._shouldThrow) {
      throw new Error('MockTransport: simulated send error')
    }
    this.sentMessages.push(message)
  }

  /** Register a handler for incoming server messages. Returns an unsubscribe function. */
  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler)
    return () => this.messageHandlers.delete(handler)
  }

  /** Register a handler invoked on (re-)connect. Returns an unsubscribe function. */
  onConnect(handler: ConnectHandler): () => void {
    this.connectHandlers.add(handler)
    return () => this.connectHandlers.delete(handler)
  }

  /** Simulate an incoming server-to-app message. */
  simulateMessage(message: ServerToAppMessage): void {
    this.messageHandlers.forEach((handler) => handler(message))
  }

  /** Simulate a WebSocket connect event. */
  simulateConnect(): void {
    this.connectHandlers.forEach((handler) => handler())
  }

  /** No-op — satisfies the Transport interface. */
  destroy(): void {
    // intentional no-op
  }
}

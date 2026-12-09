import type { IncomingMessage } from 'http'
import type { Server as HttpServer } from 'http'
import { WebSocket, WebSocketServer } from 'ws'

import { LOG_PREFIX } from '../constants.js'
import { stateStore } from '../store/stateStore.js'
import type { ServerToDashboardMessage, SnapshotData } from '../types.js'

import {
  AUTO_SNAPSHOT_DELAY,
  BRIDGE_PATH,
  HEARTBEAT_INTERVAL,
  QUERY_STATE_TIMEOUT,
  SNAPSHOT_TIMEOUT,
} from './constants.js'
import { handleAppMessage } from './messageHandler.js'

/**
 *
 */
export class DevLensServer {
  private appSocket: WebSocket | null = null
  private dashboardSockets = new Set<WebSocket>()
  private pendingSnapshotResolve: ((data: SnapshotData) => void) | null = null
  private pendingSnapshotReject: ((err: Error) => void) | null = null
  private pendingSnapshotTimer: ReturnType<typeof setTimeout> | null = null
  private pendingQueryState = new Map<
    string,
    {
      resolve: (value: unknown) => void
      reject: (err: Error) => void
      timer: ReturnType<typeof setTimeout>
    }
  >()

  private autoSnapshotTimer: ReturnType<typeof setTimeout> | null = null
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null
  readonly wss: WebSocketServer

  /**
   *
   */
  constructor(httpServer: HttpServer) {
    this.wss = new WebSocketServer({ server: httpServer })

    // Heartbeat: detect dead connections (app crash, network drop)
    this.heartbeatInterval = setInterval(() => {
      for (const ws of this.wss.clients) {
        if ((ws as WebSocket & { isAlive?: boolean }).isAlive === false) {
          ws.terminate()
          continue
        }
        ;(ws as WebSocket & { isAlive?: boolean }).isAlive = false
        ws.ping()
      }
    }, HEARTBEAT_INTERVAL)

    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      ;(ws as WebSocket & { isAlive?: boolean }).isAlive = true
      ws.on('pong', () => {
        ;(ws as WebSocket & { isAlive?: boolean }).isAlive = true
      })

      const path = req.url ?? '/'

      if (path === BRIDGE_PATH) {
        this.handleBridgeConnection(ws)
      } else {
        this.handleDashboardConnection(ws)
      }
    })
  }

  // ── Bridge connection ────────────────────────────────────────────

  private handleBridgeConnection(ws: WebSocket): void {
    if (this.appSocket) {
      this.appSocket.removeAllListeners()
      if (this.appSocket.readyState === WebSocket.OPEN) {
        this.appSocket.close()
      }
    }
    this.appSocket = ws
    console.error(`${LOG_PREFIX} App bridge connected — new session`)

    stateStore.clear()

    this.broadcastToDashboards({
      type: 'session_start',
      payload: { timestamp: new Date().toISOString() },
    })

    // Auto-request snapshot after delay
    if (this.autoSnapshotTimer) clearTimeout(this.autoSnapshotTimer)
    this.autoSnapshotTimer = setTimeout(() => {
      this.autoSnapshotTimer = null
      if (this.appSocket === ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'snapshot' }))
      }
    }, AUTO_SNAPSHOT_DELAY)

    ws.on('message', (data: Buffer) => {
      handleAppMessage(data.toString(), {
        broadcastToDashboards: (msg) => this.broadcastToDashboards(msg),
        onSnapshotResult: (snapshot) => {
          if (this.pendingSnapshotResolve) {
            this.pendingSnapshotResolve(snapshot)
            this.clearPendingSnapshot()
          }
        },
        onQueryStateResult: (requestId, value) => {
          const pending = this.pendingQueryState.get(requestId)
          if (pending) {
            clearTimeout(pending.timer)
            pending.resolve(value)
            this.pendingQueryState.delete(requestId)
          }
        },
      })
    })

    ws.on('close', () => {
      if (this.appSocket === ws) {
        this.appSocket = null
        console.error(`${LOG_PREFIX} App bridge disconnected`)
        this.broadcastToDashboards({
          type: 'app_status',
          payload: { connected: false },
        })
      }
    })
  }

  // ── Dashboard connection ─────────────────────────────────────────

  private handleDashboardConnection(ws: WebSocket): void {
    this.dashboardSockets.add(ws)
    console.error(`${LOG_PREFIX} Dashboard connected (${this.dashboardSockets.size} total)`)
    this.sendDashboardInit(ws)

    ws.on('message', (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString())
        if (message.type === 'request_snapshot') {
          if (this.appSocket && this.appSocket.readyState === WebSocket.OPEN) {
            this.appSocket.send(JSON.stringify({ type: 'snapshot' }))
          }
        }
      } catch {
        // Ignore
      }
    })

    ws.on('close', () => {
      this.dashboardSockets.delete(ws)
      console.error(`${LOG_PREFIX} Dashboard disconnected (${this.dashboardSockets.size} total)`)
    })
  }

  private sendDashboardInit(ws: WebSocket): void {
    const initMessage: ServerToDashboardMessage = {
      type: 'init',
      payload: {
        actions: stateStore.actions,
        requests: stateStore.requests,
        navState: stateStore.navState,
        consoleEntries: stateStore.consoleEntries,
        sagaEffects: stateStore.sagaEffects,
        currentState: stateStore.currentState,
        snapshot: stateStore.latestSnapshot,
        analyticsEvents: stateStore.analyticsEvents,
        appConnected: this.appSocket !== null && this.appSocket.readyState === WebSocket.OPEN,
      },
    }
    ws.send(JSON.stringify(initMessage))
  }

  private broadcastToDashboards(message: ServerToDashboardMessage): void {
    const serialized = JSON.stringify(message)
    for (const ws of this.dashboardSockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized)
      }
    }
  }

  // ── Public API (for MCP tools) ───────────────────────────────────

  /**
   *
   */
  requestSnapshot(): Promise<SnapshotData> {
    return new Promise((resolve, reject) => {
      if (!this.appSocket || this.appSocket.readyState !== WebSocket.OPEN) {
        reject(
          new Error(
            'App not connected. Make sure the app is running in __DEV__ mode with the dev-tools bridge installed.',
          ),
        )
        return
      }

      // Reject any previous pending request
      if (this.pendingSnapshotReject) {
        this.pendingSnapshotReject(new Error('Superseded by new snapshot request.'))
        this.clearPendingSnapshot()
      }

      this.pendingSnapshotResolve = resolve
      this.pendingSnapshotReject = reject
      this.pendingSnapshotTimer = setTimeout(() => {
        this.clearPendingSnapshot()
        reject(
          new Error('Snapshot request timed out after 15 seconds. The app may be unresponsive.'),
        )
      }, SNAPSHOT_TIMEOUT)

      this.appSocket.send(JSON.stringify({ type: 'snapshot' }))
    })
  }

  /**
   *
   */
  queryState(path: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (!this.appSocket || this.appSocket.readyState !== WebSocket.OPEN) {
        reject(new Error('App not connected.'))
        return
      }

      const requestId = `qs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

      const timer = setTimeout(() => {
        this.pendingQueryState.delete(requestId)
        reject(new Error('State query timed out.'))
      }, QUERY_STATE_TIMEOUT)

      this.pendingQueryState.set(requestId, { resolve, reject, timer })
      this.appSocket.send(JSON.stringify({ type: 'query_state', path, requestId }))
    })
  }

  /**
   *
   */
  isAppConnected(): boolean {
    return this.appSocket !== null && this.appSocket.readyState === WebSocket.OPEN
  }

  // ── Cleanup ──────────────────────────────────────────────────────

  /**
   *
   */
  close(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }
    if (this.autoSnapshotTimer) {
      clearTimeout(this.autoSnapshotTimer)
      this.autoSnapshotTimer = null
    }
    if (this.pendingSnapshotReject) {
      this.pendingSnapshotReject(new Error('Server closed'))
    }
    this.clearPendingSnapshot()

    for (const [, pending] of this.pendingQueryState) {
      clearTimeout(pending.timer)
      pending.reject(new Error('Server closed'))
    }
    this.pendingQueryState.clear()

    if (this.appSocket) {
      this.appSocket.removeAllListeners()
    }
    for (const ws of this.dashboardSockets) {
      ws.removeAllListeners()
    }

    this.appSocket = null
    this.dashboardSockets.clear()

    this.wss.close()
  }

  private clearPendingSnapshot(): void {
    if (this.pendingSnapshotTimer) {
      clearTimeout(this.pendingSnapshotTimer)
      this.pendingSnapshotTimer = null
    }
    this.pendingSnapshotResolve = null
    this.pendingSnapshotReject = null
  }
}

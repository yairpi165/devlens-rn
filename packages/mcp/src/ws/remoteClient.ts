/**
 * Remote client mode — used when another dev-tools server is already running.
 * MCP tools use HTTP REST API + WebSocket client to talk to the existing server
 * instead of accessing stateStore directly.
 */
import type { SagaEffectPayload, SnapshotData } from 'rn-devlens-shared'
import { stateStore } from 'rn-devlens-shared'
import WebSocket from 'ws'

import {
  DASHBOARD_WS_PATH,
  MAX_RECONNECT_RETRIES,
  REMOTE_RECONNECT_INTERVAL,
  REMOTE_RECONNECT_MAX_INTERVAL,
  REMOTE_SNAPSHOT_TIMEOUT,
} from '../constants.js'

// ── Pending snapshot state ───────────────────────────────────────────

let remotePort: number | null = null
let remoteWs: WebSocket | null = null
let pendingSnapshotResolve: ((data: SnapshotData) => void) | null = null
let pendingSnapshotReject: ((err: Error) => void) | null = null
let pendingSnapshotTimer: ReturnType<typeof setTimeout> | null = null
let appConnected = false
let reconnectAttempts = 0

function clearPendingSnapshot(): void {
  if (pendingSnapshotTimer) {
    clearTimeout(pendingSnapshotTimer)
    pendingSnapshotTimer = null
  }
  pendingSnapshotResolve = null
  pendingSnapshotReject = null
}

// ── Message handler ──────────────────────────────────────────────────

function handleInitMessage(payload: Record<string, unknown>): void {
  stateStore.clear()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = payload as Record<string, any>
  if (p.actions) for (const action of p.actions) stateStore.pushAction(action as never)
  if (p.consoleEntries) for (const entry of p.consoleEntries) stateStore.pushConsole(entry as never)
  if (p.currentState) stateStore.setCurrentState(p.currentState as Record<string, unknown>)
  if (p.navState) stateStore.setNavState(p.navState as never)
  if (p.snapshot) stateStore.setSnapshot(p.snapshot as never)
  if (p.requests) {
    for (const entry of p.requests as Array<{ request?: unknown; response?: unknown }>) {
      if (entry.request) stateStore.pushNetworkRequest(entry.request as never)
      if (entry.response) stateStore.pushNetworkResponse(entry.response as never)
    }
  }
  if (p.sagaEffects) {
    for (const effect of p.sagaEffects) stateStore.pushSagaEffect(effect as never)
  }
  if (p.analyticsEvents) {
    for (const e of p.analyticsEvents) stateStore.pushAnalyticsEvent(e as never)
  }
  if (p.appConnected != null) appConnected = p.appConnected
}

function handleMessage(message: { type: string; payload: unknown }): void {
  switch (message.type) {
    case 'init':
      handleInitMessage(message.payload as Record<string, unknown>)
      break
    case 'action':
      stateStore.pushAction(message.payload as never)
      if ((message.payload as Record<string, unknown>).state) {
        stateStore.setCurrentState(
          (message.payload as Record<string, unknown>).state as Record<string, unknown>,
        )
      }
      break
    case 'network_request':
      stateStore.pushNetworkRequest(message.payload as never)
      break
    case 'network_response':
      stateStore.pushNetworkResponse(message.payload as never)
      break
    case 'nav_state':
      stateStore.setNavState(message.payload as never)
      break
    case 'console':
      stateStore.pushConsole(message.payload as never)
      break
    case 'analytics':
      stateStore.pushAnalyticsEvent(message.payload as never)
      break
    case 'saga_effect':
      stateStore.pushSagaEffect(message.payload as SagaEffectPayload)
      break
    case 'snapshot_result':
      stateStore.setSnapshot(message.payload as never)
      if (pendingSnapshotResolve) {
        pendingSnapshotResolve(message.payload as SnapshotData)
        clearPendingSnapshot()
      }
      break
    case 'full_state':
      stateStore.setCurrentState(
        (message.payload as Record<string, unknown>).state as Record<string, unknown>,
      )
      break
    case 'app_status':
      appConnected = (message.payload as Record<string, unknown>).connected === true
      break
    case 'session_start':
      stateStore.clear()
      appConnected = true
      break
  }
}

// ── WebSocket connection ─────────────────────────────────────────────

function connectRemoteWs(port: number): void {
  const ws = new WebSocket(`ws://localhost:${port}${DASHBOARD_WS_PATH}`)

  ws.on('open', () => {
    console.error('[rn-devlens] Connected to existing server as client')
    remoteWs = ws
    reconnectAttempts = 0
  })

  ws.on('message', (data: Buffer) => {
    try {
      handleMessage(JSON.parse(data.toString()))
    } catch {
      // ignore parse errors
    }
  })

  ws.on('close', () => {
    remoteWs = null
    appConnected = false

    if (pendingSnapshotReject) {
      const rejectFn = pendingSnapshotReject
      clearPendingSnapshot()
      rejectFn(new Error('WebSocket connection closed while waiting for snapshot.'))
    }

    reconnectAttempts++
    if (reconnectAttempts > MAX_RECONNECT_RETRIES) {
      console.error('[rn-devlens] Max reconnect retries reached, giving up.')
      return
    }

    const delay = Math.min(
      REMOTE_RECONNECT_INTERVAL * Math.pow(2, reconnectAttempts - 1),
      REMOTE_RECONNECT_MAX_INTERVAL,
    )
    console.error(
      `[rn-devlens] Disconnected from existing server, reconnecting in ${delay}ms (attempt ${reconnectAttempts}/${MAX_RECONNECT_RETRIES})...`,
    )
    setTimeout(() => connectRemoteWs(port), delay)
  })

  ws.on('error', () => {
    // Will trigger close event
  })
}

// ── Public API ───────────────────────────────────────────────────────

/**
 *
 */
export function setRemoteMode(port: number): void {
  remotePort = port
  connectRemoteWs(port)
}

/**
 *
 */
export function isRemoteMode(): boolean {
  return remotePort !== null
}

/**
 *
 */
export function remoteRequestSnapshot(): Promise<SnapshotData> {
  return new Promise((resolve, reject) => {
    if (!remoteWs || remoteWs.readyState !== WebSocket.OPEN) {
      reject(new Error('Not connected to existing server.'))
      return
    }

    // Reject any previous pending request
    if (pendingSnapshotReject) {
      const prevReject = pendingSnapshotReject
      clearPendingSnapshot()
      prevReject(new Error('Superseded by new snapshot request.'))
    }

    pendingSnapshotResolve = resolve
    pendingSnapshotReject = reject
    pendingSnapshotTimer = setTimeout(() => {
      const rejectFn = pendingSnapshotReject
      clearPendingSnapshot()
      rejectFn?.(new Error('Snapshot request timed out.'))
    }, REMOTE_SNAPSHOT_TIMEOUT)

    remoteWs.send(JSON.stringify({ type: 'request_snapshot' }))
  })
}

/**
 *
 */
export function remoteIsAppConnected(): boolean {
  return appConnected
}

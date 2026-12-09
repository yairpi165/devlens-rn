import type { Server as HttpServer } from 'http'

import type { SnapshotData } from '../types.js'

import { DevLensServer } from './DevLensServer.js'

export { DevLensServer } from './DevLensServer.js'

// ── Backward-compatible module-level API ─────────────────────────

let activeServer: DevLensServer | null = null

/**
 *
 */
export function createWebSocketServer(httpServer: HttpServer): DevLensServer {
  activeServer = new DevLensServer(httpServer)
  return activeServer
}

/**
 *
 */
export function requestSnapshot(): Promise<SnapshotData> {
  if (!activeServer) return Promise.reject(new Error('Server not initialized.'))
  return activeServer.requestSnapshot()
}

/**
 *
 */
export function queryState(path: string): Promise<unknown> {
  if (!activeServer) return Promise.reject(new Error('Server not initialized.'))
  return activeServer.queryState(path)
}

/**
 *
 */
export function isAppConnected(): boolean {
  return activeServer?.isAppConnected() ?? false
}

/**
 *
 */
export function resetServerState(): void {
  activeServer?.close()
  activeServer = null
}

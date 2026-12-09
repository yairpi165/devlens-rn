import type { StoreEnhancer } from 'redux'
import type { SagaMonitor } from 'redux-saga'

export type { SagaMonitor, StoreEnhancer }

// ── WebSocket Protocol ──────────────────────────────────────────────

export type ActionPayload = {
  type: string
  /** The full Redux action object as dispatched */
  action?: Record<string, unknown> | string
  timestamp: string
  stateDiff?: StateDiff
  state?: Record<string, unknown>
}

export type StateDiff = {
  added: Record<string, unknown>
  removed: Record<string, unknown>
  changed: Record<string, { before: unknown; after: unknown }>
}

export type NetworkRequestPayload = {
  id: string
  method: string
  url: string
  headers: Record<string, string>
  body?: unknown
  timestamp: string
}

export type NetworkResponsePayload = {
  id: string
  status: number
  headers: Record<string, string>
  body?: unknown
  duration: number
  timestamp: string
}

export type NavStatePayload = {
  state: unknown
  currentRoute: string
  action?: string
  timestamp: string
}

export type ConsolePayload = {
  level: ConsoleLevel
  args: unknown[]
  timestamp: string
}

export type SagaEffectPayload = {
  effectType: string
  label?: string
  parentId?: number
  timestamp: string
}

// ── Analytics types ────────────────────────────────────────────────

export type AnalyticsEventPayload = {
  name: string
  props?: Record<string, unknown>
  timestamp: string
}

export type AnalyticsTracker = (name: string, props?: Record<string, unknown>) => void

export type SnapshotData = {
  meta: {
    timestamp: string
    platform: string
  }
  stateKeys: string[]
  fullState: Record<string, unknown>
  mmkv: {
    plain: { keys: string[]; data: Record<string, unknown> }
    encrypted: { keys: string[]; data: Record<string, unknown> }
  }
}

// ── Messages: App → Server ──────────────────────────────────────────

export type AppToServerMessage =
  | { type: 'action'; payload: ActionPayload }
  | { type: 'full_state'; payload: { state: Record<string, unknown>; timestamp: string } }
  | { type: 'network_request'; payload: NetworkRequestPayload }
  | { type: 'network_response'; payload: NetworkResponsePayload }
  | { type: 'nav_state'; payload: NavStatePayload }
  | { type: 'console'; payload: ConsolePayload }
  | { type: 'snapshot_result'; payload: SnapshotData }
  | { type: 'saga_effect'; payload: SagaEffectPayload }
  | { type: 'query_state_result'; payload: { requestId: string; value: unknown } }
  | { type: 'analytics'; payload: AnalyticsEventPayload }

// ── Messages: Server → App ──────────────────────────────────────────

export type ServerToAppMessage =
  | { type: 'snapshot' }
  | { type: 'query_state'; path: string; requestId: string }

// ── Dev Tools API ───────────────────────────────────────────────────

export type DevToolsConfig = {
  port?: number
  host?: string
}

export type DevToolsInstance = {
  enhancer: StoreEnhancer
  sagaMonitor: SagaMonitor
  trackNavigation: (navigationRef: NavigationRef) => void
  disconnect: () => void
  wrapAnalytics: (fn: AnalyticsTracker) => AnalyticsTracker
}

export type NavigationRef = {
  getCurrentRoute?: () => { name: string; params?: Record<string, unknown> } | undefined
  getRootState?: () => unknown
  addListener?: (event: string, callback: (...args: unknown[]) => void) => () => void
}

// ── Console types ───────────────────────────────────────────────────

export type ConsoleLevel = 'log' | 'warn' | 'error' | 'info' | 'debug'

// ── MMKV types ──────────────────────────────────────────────────────

export type MMKVInstance = {
  getAllKeys: () => string[]
  getString: (key: string) => string | undefined
}

export type SnapshotProvider = () => {
  state: Record<string, unknown>
  stateKeys: string[]
  mmkvPlain?: MMKVInstance
  mmkvEncrypted?: MMKVInstance
}

// ── Network types ───────────────────────────────────────────────────

export type DevToolsMeta = {
  id: string
  method: string
  url: string
  headers: Record<string, string>
  startTime: number
}

// ── Navigation internal types ───────────────────────────────────────

export type NavState = {
  routes?: { name: string; key?: string; state?: NavState; params?: Record<string, unknown> }[]
  index?: number
  type?: string
}

// ── Connect options ─────────────────────────────────────────────────

export type ConnectOptions = DevToolsConfig & {
  getState?: () => Record<string, unknown>
  getStateKeys?: () => string[]
  mmkvPlain?: MMKVInstance
  mmkvEncrypted?: MMKVInstance
}

// ── Shared protocol types ────────────────────────────────────────────

export type ConsoleLevel = 'log' | 'warn' | 'error' | 'info' | 'debug'

export type ActionPayload = {
  type: string
  action?: Record<string, unknown> | string
  payload?: unknown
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

export type AnalyticsEventPayload = {
  name: string
  props?: Record<string, unknown>
  timestamp: string
}

export type SagaEffectPayload = {
  effectType: string
  label?: string
  parentId?: number
  timestamp: string
}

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

export type AppToServerMessage =
  | { type: 'action'; payload: ActionPayload }
  | { type: 'analytics'; payload: AnalyticsEventPayload }
  | { type: 'full_state'; payload: { state: Record<string, unknown>; timestamp: string } }
  | { type: 'network_request'; payload: NetworkRequestPayload }
  | { type: 'network_response'; payload: NetworkResponsePayload }
  | { type: 'nav_state'; payload: NavStatePayload }
  | { type: 'console'; payload: ConsolePayload }
  | { type: 'snapshot_result'; payload: SnapshotData }
  | { type: 'saga_effect'; payload: SagaEffectPayload }
  | { type: 'query_state_result'; payload: { requestId: string; value: unknown } }

export type ServerToAppMessage =
  | { type: 'snapshot' }
  | { type: 'query_state'; path: string; requestId: string }

// ── Network request with matched response ───────────────────────────

export type NetworkEntry = {
  request: NetworkRequestPayload
  response?: NetworkResponsePayload
}

// ── Dashboard protocol ──────────────────────────────────────────────

export type DashboardInitPayload = {
  actions: ActionPayload[]
  requests: NetworkEntry[]
  navState: NavStatePayload | null
  consoleEntries: ConsolePayload[]
  sagaEffects: SagaEffectPayload[]
  currentState: Record<string, unknown> | null
  snapshot: SnapshotData | null
  appConnected: boolean
  analyticsEvents: AnalyticsEventPayload[]
}

export type ServerToDashboardMessage =
  | { type: 'init'; payload: DashboardInitPayload }
  | { type: 'action'; payload: ActionPayload }
  | { type: 'analytics'; payload: AnalyticsEventPayload }
  | { type: 'full_state'; payload: { state: Record<string, unknown>; timestamp: string } }
  | { type: 'network_request'; payload: NetworkRequestPayload }
  | { type: 'network_response'; payload: NetworkResponsePayload }
  | { type: 'nav_state'; payload: NavStatePayload }
  | { type: 'console'; payload: ConsolePayload }
  | { type: 'saga_effect'; payload: SagaEffectPayload }
  | { type: 'snapshot_result'; payload: SnapshotData }
  | { type: 'metro_event'; payload: MetroEvent }
  | { type: 'session_start'; payload: { timestamp: string } }
  | { type: 'app_status'; payload: { connected: boolean } }

// ── Metro types ─────────────────────────────────────────────────────

export type MetroEvent = {
  type: string
  timestamp: string
  level: 'error' | 'warning' | 'info'
  message: string
  details?: unknown
}

// ── Diff types ──────────────────────────────────────────────────────

export type DiffEntry = {
  path: string
  type: 'added' | 'removed' | 'changed'
  expected: boolean
  oldValue?: unknown
  newValue?: unknown
}

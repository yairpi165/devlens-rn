// ── Protocol types (imported from shared, aliased to dashboard names) ─

import type {
  ActionPayload,
  AnalyticsEventPayload,
  ConsolePayload,
  NavStatePayload,
  NetworkEntry as SharedNetworkEntry,
  NetworkRequestPayload,
  NetworkResponsePayload,
  SnapshotData as SharedSnapshotData,
} from 'rn-devlens-shared'

export type Action = ActionPayload
export type NetworkRequest = NetworkRequestPayload
export type NetworkResponse = NetworkResponsePayload
export type NetworkEntry = SharedNetworkEntry
export type NavState = NavStatePayload
export type ConsoleEntry = ConsolePayload
export type AnalyticsEvent = AnalyticsEventPayload
export type { StateDiff } from 'rn-devlens-shared'

// Dashboard narrows SnapshotData — only uses MMKV fields (not fullState/stateKeys)
export type SnapshotData = Pick<SharedSnapshotData, 'meta' | 'mmkv'>

export type FlatDiffEntry = {
  path: string
  type: 'add' | 'remove' | 'change'
  oldValue?: unknown
  newValue?: unknown
}

// ── Session stats types ─────────────────────────────────────────────

export type SessionStats = {
  actionCount: number
  topActionTypes: Array<{ type: string; count: number }>
  networkCount: number
  errorResponseCount: number
  avgResponseMs: number
  consoleErrorCount: number
  analyticsEventCount: number
  stateKeyCount: number
}

export type SessionStatsInput = {
  actions: Action[]
  networkEntries: NetworkEntry[]
  consoleEntries: ConsoleEntry[]
  analyticsEvents: AnalyticsEvent[]
  currentState: Record<string, unknown> | null
}

// ── Dashboard-only types ────────────────────────────────────────────

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected'

export type DevToolsState = {
  // Connection
  status: ConnectionStatus
  appConnected: boolean
  setStatus: (status: ConnectionStatus) => void
  setAppConnected: (connected: boolean) => void
  clearSession: () => void

  // Redux State
  actions: Action[]
  currentState: Record<string, unknown> | null
  pushAction: (action: Action) => void
  setActions: (actions: Action[]) => void
  setCurrentState: (state: Record<string, unknown>) => void

  // Network
  networkEntries: NetworkEntry[]
  pushNetworkRequest: (req: NetworkRequest) => void
  pushNetworkResponse: (res: NetworkResponse) => void
  setNetworkEntries: (entries: NetworkEntry[]) => void

  // Navigation
  navState: NavState | null
  navHistory: Array<{ from: string | null; to: string; action: string; timestamp: string }>
  setNavState: (state: NavState) => void

  // Console
  consoleEntries: ConsoleEntry[]
  pushConsole: (entry: ConsoleEntry) => void
  setConsoleEntries: (entries: ConsoleEntry[]) => void
  clearConsole: () => void

  // Analytics
  analyticsEvents: AnalyticsEvent[]
  pushAnalyticsEvent: (event: AnalyticsEvent) => void
  setAnalyticsEvents: (events: AnalyticsEvent[]) => void

  // MMKV
  snapshot: SnapshotData | null
  setSnapshot: (data: SnapshotData) => void
}

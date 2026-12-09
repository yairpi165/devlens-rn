/**
 * Integration test helper: factory functions that create correctly-typed
 * messages matching the REAL bridge → server protocol.
 *
 * Every factory returns `{ type, payload }` matching AppToServerMessage
 * from types.ts — exactly what the bridge sends over WebSocket.
 */

import type {
  ActionPayload,
  AnalyticsEventPayload,
  ConsolePayload,
  NavStatePayload,
  NetworkRequestPayload,
  NetworkResponsePayload,
  SnapshotData,
  StateDiff,
} from '../../../types.js'

// ── Helpers ────────────────────────────────────────────────────────────

function isoNow(): string {
  return new Date().toISOString()
}

let idCounter = 0
function nextId(prefix = 'id'): string {
  return `${prefix}-${++idCounter}-${Math.random().toString(36).slice(2, 6)}`
}

/** Reset the internal counter (useful in beforeEach). */
export function resetFactoryCounters(): void {
  idCounter = 0
}

// ── Action ─────────────────────────────────────────────────────────────

export type MakeActionOpts = {
  payload?: unknown
  state?: Record<string, unknown>
  stateDiff?: StateDiff
  timestamp?: string
}

/**
 * Create an `action` message as sent by the bridge.
 *
 * @param type - The Redux action type (e.g. 'USER_LOGIN')
 * @param opts - Optional overrides for payload, state, stateDiff, timestamp
 */
export function makeAction(type: string, opts: MakeActionOpts = {}) {
  const actionPayload: ActionPayload = {
    type,
    timestamp: opts.timestamp ?? isoNow(),
    ...(opts.payload !== undefined && { payload: opts.payload }),
    ...(opts.state !== undefined && { state: opts.state }),
    ...(opts.stateDiff !== undefined && { stateDiff: opts.stateDiff }),
  }

  return {
    type: 'action' as const,
    payload: actionPayload,
  }
}

// ── Network Request ────────────────────────────────────────────────────

/**
 * Create a `network_request` message as sent by the bridge.
 */
export function makeNetworkRequest(
  id: string,
  method: string = 'GET',
  url: string = 'https://api.example.com/data',
) {
  const requestPayload: NetworkRequestPayload = {
    id,
    method,
    url,
    headers: { 'Content-Type': 'application/json' },
    timestamp: isoNow(),
  }

  return {
    type: 'network_request' as const,
    payload: requestPayload,
  }
}

// ── Network Response ───────────────────────────────────────────────────

/**
 * Create a `network_response` message as sent by the bridge.
 */
export function makeNetworkResponse(id: string, status: number = 200, duration: number = 150) {
  const responsePayload: NetworkResponsePayload = {
    id,
    status,
    headers: { 'Content-Type': 'application/json' },
    body: undefined,
    duration,
    timestamp: isoNow(),
  }

  return {
    type: 'network_response' as const,
    payload: responsePayload,
  }
}

// ── Navigation State ───────────────────────────────────────────────────

/**
 * Create a `nav_state` message as sent by the bridge.
 */
export function makeNavState(
  currentRoute: string = 'HomeScreen',
  state?: unknown,
  action?: string,
) {
  const navPayload: NavStatePayload & { action?: string } = {
    state: state ?? {
      index: 0,
      routes: [{ name: currentRoute, key: `${currentRoute}-${nextId('nav')}` }],
    },
    currentRoute,
    timestamp: isoNow(),
    ...(action !== undefined && { action }),
  }

  return {
    type: 'nav_state' as const,
    payload: navPayload,
  }
}

// ── Console ────────────────────────────────────────────────────────────

/**
 * Create a `console` message as sent by the bridge.
 */
export function makeConsole(
  level: ConsolePayload['level'] = 'log',
  args: unknown[] = ['test log message'],
) {
  const consolePayload: ConsolePayload = {
    level,
    args,
    timestamp: isoNow(),
  }

  return {
    type: 'console' as const,
    payload: consolePayload,
  }
}

// ── Full State ─────────────────────────────────────────────────────────

/**
 * Create a `full_state` message as sent by the bridge.
 */
export function makeFullState(state: Record<string, unknown> = { app: { initialized: true } }) {
  return {
    type: 'full_state' as const,
    payload: {
      state,
      timestamp: isoNow(),
    },
  }
}

// ── Snapshot Result ────────────────────────────────────────────────────

/**
 * Create a `snapshot_result` message as sent by the bridge.
 */
export function makeSnapshotResult(overrides: Partial<SnapshotData> = {}) {
  const snapshot: SnapshotData = {
    meta: overrides.meta ?? {
      timestamp: isoNow(),
      platform: 'ios',
    },
    stateKeys: overrides.stateKeys ?? ['auth', 'ui', 'api'],
    fullState: overrides.fullState ?? {
      auth: { token: 'test-token', userId: 1 },
      ui: { theme: 'dark' },
      api: { queries: {} },
    },
    mmkv: overrides.mmkv ?? {
      plain: {
        keys: ['onboarding_complete', 'locale'],
        data: { onboarding_complete: true, locale: 'en' },
      },
      encrypted: {
        keys: ['session_token'],
        data: { session_token: 'encrypted-abc123' },
      },
    },
  }

  return {
    type: 'snapshot_result' as const,
    payload: snapshot,
  }
}

// ── Query State Result ─────────────────────────────────────────────────

/**
 * Create a `query_state_result` message as sent by the bridge.
 */
export function makeQueryStateResult(requestId: string, value: unknown) {
  return {
    type: 'query_state_result' as const,
    payload: {
      requestId,
      value,
    },
  }
}

// ── Analytics Event ────────────────────────────────────────────────────────

/**
 * Create an `analytics` message as sent by the bridge.
 */
export function makeAnalyticsEvent(overrides: Partial<AnalyticsEventPayload> = {}) {
  const analyticsPayload: AnalyticsEventPayload = {
    name: overrides.name ?? 'test_event',
    timestamp: overrides.timestamp ?? isoNow(),
    ...(overrides.props !== undefined && { props: overrides.props }),
  }

  return {
    type: 'analytics' as const,
    payload: analyticsPayload,
  }
}

// ── Saga Effect ────────────────────────────────────────────────────────

/**
 * Create a `saga_effect` message as sent by the bridge.
 */
export function makeSagaEffect(
  effectType: string = 'TAKE',
  opts: { label?: string; parentId?: number } = {},
) {
  return {
    type: 'saga_effect' as const,
    payload: {
      effectType,
      timestamp: isoNow(),
      ...(opts.label !== undefined && { label: opts.label }),
      ...(opts.parentId !== undefined && { parentId: opts.parentId }),
    },
  }
}

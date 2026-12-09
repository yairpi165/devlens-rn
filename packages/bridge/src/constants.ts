import type { ConsoleLevel } from './types'

// ── Transport ────────────────────────────────────────────────────────
export const DEFAULT_PORT = 8766
export const RECONNECT_INTERVAL = 3_000
export const MAX_QUEUE_SIZE = 200
export const BRIDGE_WS_PATH = '/bridge'
export const ANDROID_EMULATOR_HOST = '10.0.2.2'
export const DEV_LOCALHOST = 'localhost'
export const SCRIPT_URL_HOST_RE = /^https?:\/\/([^/:]+)/

// ── Serialization ────────────────────────────────────────────────────
export const MAX_SERIALIZE_DEPTH = 3
export const MAX_BODY_SIZE = 50_000
export const MAX_RESPONSE_SIZE = 1_048_576
export const MAX_ANALYTICS_PROPS_SIZE = 50_000

// ── Performance ─────────────────────────────────────────────────────
export const FULL_STATE_THROTTLE = 2_000
export const MAX_DIFF_VALUE_SIZE = 10_000
export const MAX_ACTION_PAYLOAD_SIZE = 50_000

// ── Console ──────────────────────────────────────────────────────────
export const CONSOLE_LEVELS: ConsoleLevel[] = ['log', 'warn', 'error', 'info', 'debug']
// eslint-disable-next-line no-control-regex
export const ANSI_RE = /\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g

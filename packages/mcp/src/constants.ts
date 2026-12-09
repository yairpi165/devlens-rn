export const NOT_RUNNING_MSG =
  'rn-devlens server is not running. Start it first by running:\n\n  rn-devlens\n\nThen restart Claude Code so the MCP client can connect.'

export const MAX_STATUS_TEXT_LENGTH = 200

// ── Remote Client ────────────────────────────────────────────────────
export const REMOTE_RECONNECT_INTERVAL = 3_000
export const REMOTE_RECONNECT_MAX_INTERVAL = 30_000
export const MAX_RECONNECT_RETRIES = 10
export const REMOTE_SNAPSHOT_TIMEOUT = 15_000
export { DASHBOARD_WS_PATH } from 'rn-devlens-shared'

// ── Diff ─────────────────────────────────────────────────────────────
export const MAX_DIFF_DEPTH = 10
export const VOLATILE_PATTERNS = [
  /\.fulfilledTimeStamp$/,
  /\.startedTimeStamp$/,
  /\.requestId$/,
  /\.queries\.[^.]+\.status$/,
  /\.mutations\.[^.]+\.status$/,
  /\.subscriptions\./,
  /\.queries\.[^.]+\.timestamp$/,
  /\.mutations\.[^.]+\.timestamp$/,
  /\.lastUpdated$/,
  /\.isLoading$/,
  /\.isUninitialized$/,
]

// ── Report ───────────────────────────────────────────────────────────
export const MAX_JSON_TREE_DEPTH = 8
export const MAX_STRING_PREVIEW_LENGTH = 200
export const MAX_ARRAY_PREVIEW_ITEMS = 10
export const INDENT_PX = 16

# RN DevLens — React Native Dev Tools

## Overview

Real-time debugging suite for React Native apps. Provides state inspection, network monitoring, navigation tracking, console capture, analytics capture, and MMKV storage snapshots — all through a web dashboard and MCP tools for Claude Code.

**Architecture**: App → Bridge (WebSocket) → Server → Dashboard / MCP

## Monorepo Structure

```
packages/
├── shared/      # Private — protocol types + StateStore singleton
├── bridge/      # Published — RN app-side library (7 plugins)
├── mcp/         # Published — 15 MCP tools (one file per tool) + report + diff + remoteClient
├── server/      # Published — Express + WebSocket server (DevLensServer class) + CLI
└── dashboard/   # Private — React + Vite SPA (6 tabs)
```

**Build order**: `bridge → shared → dashboard → mcp → server`

## Tech Stack

| Area      | Tool                                                     |
| --------- | -------------------------------------------------------- |
| Shared    | TypeScript (types + StateStore)                          |
| Bridge    | TypeScript, WebSocket, Redux store enhancer              |
| MCP       | TypeScript, @modelcontextprotocol/sdk                    |
| Server    | Express, ws                                              |
| Dashboard | React 18, Vite, Material-UI v7, Zustand, react-router v7 |
| Monorepo  | Yarn workspaces, git tags (independent versioning)       |
| Build     | TypeScript (shared/bridge/mcp/server), Vite (dashboard)  |

## Quick Start

```bash
yarn install
yarn build                    # Build all packages
yarn dev                      # Dev mode: Vite dashboard (8767) + server (8766)
rn-devlens                    # Production: server + dashboard on 8766
rn-devlens --mcp-only         # MCP client only (connects to existing server)
rn-devlens --no-dashboard     # Server without opening browser
```

## Ports

| Port | Purpose                                                                         |
| ---- | ------------------------------------------------------------------------------- |
| 8766 | HTTP server, REST API, WebSocket (`/bridge` for app, `/dashboard` for browsers) |
| 8767 | Vite dev server (dev mode only, `strictPort: true`)                             |

## End-to-End Data Flow

### App → Dashboard (live)

1. App dispatches Redux action
2. Bridge plugin intercepts → computes shallow StateDiff → sends via WebSocket
3. Server receives on `/bridge` → stores in stateStore → broadcasts to all `/dashboard` clients
4. Dashboard Zustand store updates → React re-renders

### MCP Snapshot Flow

1. Claude calls `take_snapshot` MCP tool
2. Server sends `{type: 'snapshot'}` to app via bridge
3. Bridge reads MMKV (plain + encrypted) + Redux state → sends back `snapshot_result`
4. Server saves to `data/snapshot_*.json`

### State Query Flow

1. Claude calls `query_state("persisted.user.email")`
2. Server sends `{type: 'query_state', path, requestId}` to app
3. Bridge navigates path in Redux state → sends `query_state_result`
4. Server resolves promise → returns to MCP

## Package Details

### Shared (`rn-devlens-shared`) — Private

Canonical source for protocol types and state management. Not published to npm.

- `types.ts` — All protocol types (ActionPayload, SnapshotData, DiffEntry, etc.)
- `store/stateStore.ts` — StateStore class + singleton. In-memory circular buffers:
  - actions: max 500, requests: max 200, consoleEntries: max 500, sagaEffects: max 200, analyticsEvents: max 500
  - navState, currentState, latestSnapshot

### Bridge (`rn-devlens-bridge`) — Published

NPM package installed in the RN app. **Never crashes the app** — all errors caught silently. **No-op in production** — `__DEV__` guard in `initDevTools` and `connectDevTools`.

**File structure**: `constants.ts`, `utils.ts`, `types.ts`, `transport.ts`, `plugins/`

**Plugins** (7):

- `reduxPlugin` — Store enhancer. Wraps `dispatch()`, computes StateDiff
- `networkPlugin/` — Split into `fetch.ts` + `xhr.ts` + `index.ts`. Captures request/response with headers, body (truncated >50KB), timing
- `consolePlugin` — Patches console.log/warn/error/info/debug. Strips ANSI, handles circular refs
- `navigationPlugin` — Tracks React Navigation state changes. Infers action type (Push/Pop/Switch Tab/Navigate/Reset)
- `mmkvPlugin` — Reads MMKV plain & encrypted storage on demand (snapshot requests)
- `sagaPlugin` — Monitors Redux Saga effects (start/resolve/reject)
- `analyticsPlugin`: wraps a user-provided analytics tracker via `instance.wrapAnalytics(fn)` and reports each fired event (name + props). Forwards to the real tracker first, never throws. No-op in production.

**Transport** (`transport.ts`): WebSocket with auto-reconnect, message queue (max 200), Android/iOS host detection

### MCP (`rn-devlens-mcp`) — Published

15 MCP tools for AI-assisted debugging. **One Tool Per File** pattern.

**File structure**:

```
mcp/src/
  tools/              # 15 tool files + index.ts (registry)
  report/             # HTML report (index + renderJsonTree + renderDiffTab + styles)
  store/              # diff.ts, snapshots.ts
  ws/                 # remoteClient.ts
  constants.ts, utils.ts, types.ts, index.ts
```

**ServerConnector** — dependency injection interface:

```typescript
type ServerConnector = {
  requestSnapshot: () => Promise<SnapshotData>
  queryState: (path: string) => Promise<unknown>
  isAppConnected: () => boolean
}
```

- `registerTools(server, connector?)` — server passes connector for local mode
- Remote mode (`--mcp-only`) — uses `remoteClient.ts` which mirrors data into stateStore
- `ToolContext = ServerConnector` — no type duplication

**Tools** (15): `take_snapshot`, `save_baseline`, `diff_with_baseline`, `generate_report`, `get_snapshot_data`, `get_metro_logs`, `get_metro_errors`, `get_metro_status`, `clear_logs`, `query_state`, `list_recent_actions`, `get_action_detail`, `get_nav_state`, `list_network_requests`, `list_analytics_events`

### Server (`rn-devlens`) — Published

Express + WebSocket. Globally installable CLI. Imports from `rn-devlens-shared` + `rn-devlens-mcp`.

**WebSocket Protocol**:

- `/bridge` path: Single app connection. New connection clears session. Auto-requests snapshot after 3s
- `/dashboard` path: Multiple browsers. Gets `init` message with full session history on connect

**REST API** (fallback): `/api/state`, `/api/actions`, `/api/requests`, `/api/nav`, `/api/console`

**Auto port forwarding** (`src/portForwarding.ts`): On CLI startup, runs `adb reverse tcp:8766 tcp:8766` for each connected Android device. Safe no-op if `adb` is not on PATH. iOS USB is intentionally NOT handled — iproxy only forwards Mac→Device, and iOS has no standard tool for Device→Mac forwarding; iOS users connect via Wi-Fi (bridge's scriptURL detection picks up the LAN IP). Consumer apps need zero config — no `host` in `connectDevTools`, no `metro.config.js` change.

### Dashboard (`rn-devlens-dashboard`)

React SPA served by the server (or Vite in dev mode).

**Tabs**:

1. **State** — Redux actions list (left) + Action Detail / State Tree (right)
   - FlatDiffView: deep diff to leaf-level, shows path + inline before→after
   - Filter toggle: hide actions without real state changes
   - Search across payload and state changes
2. **Storage** — MMKV plain & encrypted with JSON tree explorer
3. **Network** — HTTP requests with expandable details, filter by URL/status
4. **Navigation** — Route state tree + history timeline with action type inference
5. **Console** — Log output with level filtering, colored badges, autoscroll
6. **Analytics** — captured analytics events (name + props via JsonTree, searchable) plus a session-stats panel (`computeSessionStats` over existing session data). Autoscrolls only when the visible list grows.

**Key Components**:

- `JsonTree` — Recursive JSON explorer with search, focus, and expandPaths modes
- `FlatDiffView` — Flat list of leaf-level changes with ADD/DEL/UPD chips + `hasRealChanges()` utility
- `DiffTree` — Tree-based diff view (available but not currently primary)
- `ResizablePanel` — Draggable divider for split layouts
- `ActionList` — Virtualized action list with selection

**Store** (Zustand): Single store with connection state, actions, network entries, nav state, console entries, snapshot. Max limits match server.

**WebSocket Hook**: Singleton connection to `ws://{hostname}:8766/dashboard`. Auto-reconnect 2s. Handles init, session_start, app_status, action, full_state, network, nav, console, snapshot messages.

## Key Types (all in `packages/shared/src/types.ts`)

```typescript
type ActionPayload = {
  type: string
  payload?: unknown
  timestamp: string
  stateDiff?: StateDiff
  state?: Record<string, unknown>
}

type StateDiff = {
  added: Record<string, unknown>
  removed: Record<string, unknown>
  changed: Record<string, { before: unknown; after: unknown }>
}

type SnapshotData = {
  meta: { timestamp: string; platform: string }
  stateKeys: string[]
  fullState: Record<string, unknown>
  mmkv: { plain: { keys: string[]; data: Record<string, unknown> }; encrypted: { ... } }
}

type DiffEntry = {
  path: string
  type: 'added' | 'removed' | 'changed'
  expected: boolean
  oldValue?: unknown
  newValue?: unknown
}

// Also: NetworkRequestPayload, NetworkResponsePayload, NavStatePayload,
// ConsolePayload, SagaEffectPayload, AnalyticsEventPayload, NetworkEntry,
// DashboardInitPayload, AppToServerMessage, ServerToDashboardMessage, MetroEvent
```

## Build & Deploy

### Development

```bash
yarn dev    # Vite dashboard (8767) + tsx server (8766) via concurrently
            # DEVLENS_DEV=1 enables proxy from server to Vite
```

### Production (global install)

```bash
yarn build                          # Build all
cd packages/server && npm pack      # Creates rn-devlens-0.1.0.tgz
npm install -g ./rn-devlens-0.1.0.tgz
```

### MCP Registration

```bash
claude mcp add -s user devlens -- rn-devlens --mcp-only
# Must restart Claude Code after reinstall
```

## App Integration

```typescript
import { connectDevTools } from 'rn-devlens-bridge'

const devTools = connectDevTools({
  port: 8766,
  getState: () => store.getState(),
  mmkvPlain: mmkv,
  mmkvEncrypted: mmkvEncrypted,
})
devTools.trackNavigation(navigationRef)

// Analytics tab: route the app's analytics chokepoint through wrapAnalytics.
// Forwards to the real tracker first, then reports the event. No-op in production.
const track = devTools.wrapAnalytics(realTrack)
```

## Server Architecture (`packages/server/src/ws/server.ts`)

The WebSocket server uses a `DevLensServer` class (not module-level singletons) for proper test isolation:

- All state (appSocket, dashboardSockets, timers, pending promises) is per-instance
- `close()` cleans up everything: timers, sockets, WSS, stateStore
- 30s heartbeat (ping/pong) detects dead connections
- `requestSnapshot()` rejects previous pending call on concurrent access
- Backward-compatible module-level functions delegate to a singleton instance
- Server imports `registerTools` from `rn-devlens-mcp` and passes a `ServerConnector`

## Testing

```bash
yarn test                     # Run all 724 tests (~8s)
yarn test:ci                  # Coverage + reporters to output/
```

**CI**: GitHub Actions (`.github/workflows/ci.yml`) runs on every PR and push to `main`, on Node 22 and 24: `yarn install --immutable`, `yarn lint`, `yarn format:check`, `yarn tsc`, `yarn test:ci`, `yarn build`. Test reports are uploaded as an artifact.

**Stack**: Jest for all packages (`ts-jest` for bridge/shared/mcp/server, `@swc/jest` for dashboard)

**Output** (`output/`):

- `coverage/` — HTML + cobertura
- `junit.xml` — jest-junit
- `test-report.html` — jest-html-reporter

**Integration tests** (`packages/server/src/__tests__/integration/`):

- Real Express + DevLensServer on random port — zero mocks
- `TestBridgeClient` / `TestDashboardClient` with real WebSocket
- Tests: dataFlow (17), sessionAndMultiClient (9), snapshotAndQuery (12)
- Key pattern: register message listener BEFORE awaiting `open` to avoid losing `init`

**Pre-commit** (lefthook): lint-staged + tsc (all 5 packages) + test

## ESLint & Prettier

- ESLint flat config: TypeScript + React + Prettier + simple-import-sort + jsx-no-bind
- Prettier: singleQuote, trailingComma all, printWidth 100
- `yarn lint` / `yarn lint:fix` / `yarn format`

## Versioning (Git Tags)

Independent versioning per package via git tags:

- **Tag format**: `v{semver}_{suffix}` — e.g., `v1.2.3_bridge`, `v0.1.0_mcp`
- **Published**: `rn-devlens-bridge`, `rn-devlens-shared`, `rn-devlens-mcp`, `rn-devlens` (server)
- **Private** (never published): `rn-devlens-dashboard`
- Publish order when shared changes: `shared → mcp → server`

## Design Principles

- **Never crash the app** — bridge catches all errors silently
- **Bounded memory** — circular buffers with max limits everywhere
- **Payload safety** — truncate bodies >50KB, limit serialization depth
- **General purpose** — not coupled to any specific app. Sends full action objects (not just RTK `action.payload`)
- **Regression testing** — baseline → snapshot → diff → report workflow
- **Volatile filtering** — RTK Query timestamps, loading states, subscriptions ignored in diffs

## Snapshot Diff Volatility Patterns

These patterns are ignored in baseline diffs (expected noise):

- `.fulfilledTimeStamp`, `.startedTimeStamp`, `.requestId`
- `.status`, `.subscriptions.*`, `.timestamp`, `.lastUpdated`
- `.isLoading`, `.isUninitialized`

## SOLID Architecture Rules

### Bridge — Plugin Registry (Open/Closed)

- Plugins MUST be registered via a `PluginInstaller[]` array, never hardcoded in `connectDevTools`.
- A `PluginInstaller` is a function: `(transport: Transport) => () => void`
- Adding a new plugin should NEVER require modifying `connectDevTools` or `initDevTools`.
- Users should be able to pass custom plugins via the config object.

### Shared — Split StateStore Responsibilities (SRP)

- `StateStore` must NOT contain observer/listener logic — extract to a generic `Observable<T>` mixin or utility.
- Bounded buffer logic (max size + shift) must live in a reusable `BoundedArray<T>` utility, not inline in StateStore methods.
- Split `types.ts` into `protocol.ts` (wire format messages) and `models.ts` (data structures / domain types).

### Server — Dependency Injection for MCP Tools (DIP) ✅ IMPLEMENTED

- MCP tools receive a `ServerConnector` via dependency injection (no direct singleton imports for server functions).
- `registerTools(server, connector?)` in `packages/mcp/src/tools/index.ts`
- `ToolContext = ServerConnector` — tools use `context.requestSnapshot()`, `context.queryState()`, `context.isAppConnected()`
- Remote mode builds its own context from `remoteClient.ts`
- Note: tools still import `stateStore` from `rn-devlens-shared` for read-only data (actions, consoleEntries, etc.) — this is acceptable for query-only access.

### Dashboard — Zustand Slices (ISP)

- The monolithic `DevToolsState` store must be split into domain slices:
  - `useConnectionStore` — status, appConnected
  - `useReduxStore` — actions, currentState, pushAction
  - `useNetworkStore` — networkEntries, push/update
  - `useNavigationStore` — navState, navHistory
  - `useConsoleStore` — consoleEntries, push/clear
  - `useStorageStore` — snapshot, setSnapshot
- Each tab component must only subscribe to its own slice.
- `useWebSocket` dispatches incoming messages to the relevant slice by message type.

### MCP Tools — One Tool Per File (SRP) ✅ IMPLEMENTED

- Each MCP tool lives in its own file under `packages/mcp/src/tools/<toolName>.ts`.
- Each file exports a `ToolDefinition`: `{ name, description, inputSchema, handler }`.
- Handler signature: `(args: Record<string, unknown>, context: ToolContext) => Promise<ToolResult>`
- `tools/index.ts` collects all tools and registers them.
- Adding a new tool = adding one file + one import line.

## Code Style Rules

### File Organization

- **Max ~200 lines per file.** If a file grows beyond that — split it.
- Every module should have dedicated files by concern:
  - `types.ts` — all types and type aliases (never in implementation files)
  - `constants.ts` — magic numbers, enums, config values, static mappings
  - `hooks.ts` (or `use<Name>.ts`) — custom React hooks, extracted from components
  - `utils.ts` — pure helper functions
- Components must be thin: render + hooks. Logic lives in hooks/utils.

### Extraction Rules

- **No inline style objects, functions, arrays, or object literals in JSX** — always extract to a const or a separate file.
- **No magic numbers or strings** — extract to `constants.ts` with descriptive names.
- **No logic in components** — extract to custom hooks or utility functions.
- If a piece of logic is used in 2+ places, extract to a shared util. If used once but is complex (>5 lines), extract to a named function for readability.

### TypeScript Conventions

- Always `type` over `interface`.
- Types always in `types.ts`, never in implementation files.
- Prefer named exports over default exports.
- Every new utility must have co-located tests.

### General

- Prefer grouped namespace imports over many individual imports when available.
- Never re-export directly from 3rd-party libs (wrap in a function). Types OK to re-export.

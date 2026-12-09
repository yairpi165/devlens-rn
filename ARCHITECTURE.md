# RN DevLens — Architecture Document

## System Overview

RN DevLens is a real-time debugging suite for React Native applications. It provides live inspection of Redux state, network traffic, navigation changes, console output, and MMKV storage through three integrated components.

```
┌─────────────────────┐     WebSocket      ┌─────────────────────┐     WebSocket      ┌─────────────────────┐
│                     │    /bridge          │                     │    /dashboard       │                     │
│   React Native App  │ ──────────────────→ │      Server         │ ←────────────────── │     Dashboard       │
│   + Bridge Package  │                     │   (Express + WS)    │                     │   (React SPA)       │
│                     │ ←────────────────── │                     │ ──────────────────→ │                     │
└─────────────────────┘   snapshot/query    └─────────────────────┘   init/broadcast    └─────────────────────┘
                           requests               │
                                                   │ stdio
                                                   ↓
                                            ┌─────────────────────┐
                                            │    MCP Client       │
                                            │   (Claude Code)     │
                                            └─────────────────────┘
```

## Package Architecture

### Bridge (`packages/bridge`)

The bridge is an NPM package installed in the React Native app. It uses a **plugin architecture** where each domain (Redux, network, console, etc.) is encapsulated in its own plugin.

```
bridge/
├── index.ts          # Public API: connectDevTools(), initDevTools()
├── transport.ts      # WebSocket client with reconnect + message queue
├── types.ts          # Protocol types shared with server
└── plugins/
    ├── reduxPlugin.ts       # Redux store enhancer
    ├── networkPlugin.ts     # fetch() + XMLHttpRequest interceptor
    ├── consolePlugin.ts     # console.* patcher
    ├── navigationPlugin.ts  # React Navigation state listener
    ├── mmkvPlugin.ts        # MMKV reader + state query handler
    └── sagaPlugin.ts        # Redux Saga effect monitor
```

**Transport layer**:

- Connects to `ws://{host}:{port}/bridge`
- Auto-reconnects every 3 seconds
- Queues up to 200 messages while disconnected (drops oldest)
- Android uses `10.0.2.2` (emulator host), iOS uses `localhost`

**Plugin design**:
Each plugin receives a `transport` object and domain-specific dependencies. Plugins are initialized in `connectDevTools()` and never throw — all errors are caught silently to protect the host app.

```
┌──────────────────────────────────────────────────────┐
│                     connectDevTools()                 │
│                                                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐          │
│  │  Redux   │  │ Network  │  │ Console  │  ...      │
│  │  Plugin  │  │  Plugin  │  │  Plugin  │          │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘          │
│       │              │              │                │
│       └──────────────┴──────────────┘                │
│                      │                               │
│              ┌───────┴───────┐                       │
│              │   Transport   │                       │
│              │  (WebSocket)  │                       │
│              └───────────────┘                       │
└──────────────────────────────────────────────────────┘
```

**Redux plugin detail**:
Uses a store enhancer (not middleware) to wrap `dispatch()`. On each dispatch:

1. Capture previous state reference
2. Call original dispatch
3. Capture next state reference
4. Compute shallow StateDiff (top-level key comparison)
5. Send action object + diff + full state

The shallow diff compares top-level reducer keys by reference (`!==`). Deep diffing happens in the dashboard.

### Server (`packages/server`)

The server is a Node.js process that acts as the hub between the app, dashboard, and MCP.

```
server/
├── index.ts              # Startup: HTTP server + WS + optional MCP
├── types.ts              # Protocol types
├── dashboard/
│   └── serve.ts          # Express app: REST API + static files + dev proxy
├── ws/
│   ├── server.ts         # WebSocket protocol: /bridge + /dashboard
│   └── remoteClient.ts   # MCP-only mode: connects as dashboard client
├── store/
│   ├── stateStore.ts     # In-memory state with bounded buffers
│   └── diff.ts           # Deep diff for snapshot comparison
├── mcp/
│   ├── client.ts         # MCP stdio transport setup
│   └── tools.ts          # 14 MCP tool implementations
└── report.ts             # HTML report generation
```

**WebSocket protocol**:

Two distinct WebSocket paths on the same HTTP server:

| Path         | Direction        | Purpose                                              |
| ------------ | ---------------- | ---------------------------------------------------- |
| `/bridge`    | App → Server     | Single connection. New app connection clears session |
| `/dashboard` | Server ↔ Browser | Multiple connections. Gets `init` with full history  |

Messages from app are stored in `stateStore` and broadcast to all dashboard clients.

**State store** — bounded circular buffers:

```
┌─────────────────────────────────────┐
│           stateStore                │
│                                     │
│  actions[]         max 500          │
│  requests[]        max 200          │
│  consoleEntries[]  max 500          │
│  sagaEffects[]     max 200          │
│  navState          latest only      │
│  currentState      latest only      │
│  latestSnapshot    latest only      │
└─────────────────────────────────────┘
```

**Three execution modes**:

```
rn-devlens                    Mode A: Full server + dashboard + MCP
rn-devlens --no-dashboard     Mode B: Full server + MCP (no browser)
rn-devlens --mcp-only         Mode C: Client only, connects to existing server
```

Mode C (`--mcp-only`) is used for Claude Code integration. It connects to an existing server's `/dashboard` WebSocket, mirrors all data into a local stateStore, and exposes MCP tools against the mirrored data.

### Dashboard (`packages/dashboard`)

Single-page React application with 5 tab views.

```
dashboard/
├── App.tsx                   # Layout, routing, tabs
├── store.ts                  # Zustand global state
├── theme.ts                  # MUI dark theme + syntax colors
├── hooks/
│   └── useWebSocket.ts       # Singleton WS connection to server
├── tabs/
│   ├── StateTab.tsx          # Redux actions + state inspection
│   ├── useStateTab.ts        # State tab logic (filtering, selection)
│   ├── MMKVTab.tsx           # MMKV storage viewer
│   ├── NetworkTab.tsx        # HTTP request inspector
│   ├── NavigationTab.tsx     # Route tree + history
│   ├── MetroTab.tsx          # Console output viewer
│   └── types.ts              # Tab-specific types
└── components/
    ├── JsonTree.tsx           # Recursive JSON explorer
    ├── FlatDiffView.tsx       # Flat leaf-level diff display
    ├── DiffTree.tsx           # Tree-based diff (alternative)
    ├── ActionList.tsx         # Action list with selection
    ├── ResizablePanel.tsx     # Draggable split pane
    ├── SearchField.tsx        # Search input
    ├── EmptyState.tsx         # Placeholder
    └── types.ts               # Component prop types
```

**Dashboard ↔ Server connection**:

```
Browser loads dashboard
        │
        ↓
useWebSocket connects to ws://localhost:8766/dashboard
        │
        ↓
Server sends 'init' message with full session history
        │
        ↓
Zustand store populated (actions, network, console, nav, state)
        │
        ↓
Live updates streamed as app dispatches actions
```

**State Tab architecture** (most complex tab):

```
┌──────────────────────────────────────────────────────────┐
│  StateTab                                                │
│                                                          │
│  ┌─────────────┐  ┌───────────────────────────────────┐ │
│  │ Left Panel  │  │ Right Panel                       │ │
│  │ (resizable) │  │                                   │ │
│  │             │  │ ┌─────────────┬────────────────┐  │ │
│  │ SearchField │  │ │Action Detail│  State Tree    │  │ │
│  │             │  │ └─────────────┴────────────────┘  │ │
│  │ Filter      │  │                                   │ │
│  │ toggle      │  │ ACTION chip                       │ │
│  │ (hide no    │  │   └── JsonTree (full action obj)  │ │
│  │  changes)   │  │                                   │ │
│  │             │  │ STATE CHANGES chip                 │ │
│  │ ActionList  │  │   └── FlatDiffView                │ │
│  │  (filtered) │  │       ├── ADD  path: value        │ │
│  │             │  │       ├── DEL  path: value        │ │
│  │             │  │       └── UPD  path: old → new    │ │
│  └─────────────┘  └───────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

**FlatDiffView** — the state changes display:

- Takes a shallow `StateDiff` (from bridge) and deep-diffs it to leaf level
- Displays flat list of changed paths with inline before→after values
- `hasRealChanges()` — fast boolean check for whether a StateDiff has actual leaf-level changes (not just reference changes)
- Used by the action list filter to hide noise actions

## Protocol

### Message Types: App → Server

| type                 | payload                                            | trigger                      |
| -------------------- | -------------------------------------------------- | ---------------------------- |
| `action`             | `{type, action, timestamp, stateDiff, state}`      | Every Redux dispatch         |
| `full_state`         | `{state, timestamp}`                               | On bridge connect            |
| `network_request`    | `{id, method, url, headers, body, timestamp}`      | fetch/XHR open               |
| `network_response`   | `{id, status, headers, body, duration, timestamp}` | fetch/XHR complete           |
| `nav_state`          | `{state, currentRoute, action, timestamp}`         | Navigation change            |
| `console`            | `{level, args, timestamp}`                         | console.log/warn/error/etc   |
| `snapshot_result`    | `{meta, mmkv}`                                     | Response to snapshot request |
| `query_state_result` | `{requestId, value}`                               | Response to state query      |
| `saga_effect`        | `{effectId, type, label, ...}`                     | Saga effect lifecycle        |

### Message Types: Server → App

| type          | payload             | trigger                       |
| ------------- | ------------------- | ----------------------------- |
| `snapshot`    | —                   | MCP tool or dashboard request |
| `query_state` | `{path, requestId}` | MCP `query_state` tool        |

### Message Types: Server → Dashboard

| type             | payload                                                                               | trigger                        |
| ---------------- | ------------------------------------------------------------------------------------- | ------------------------------ |
| `init`           | `{actions, requests, consoleEntries, navState, currentState, snapshot, appConnected}` | Dashboard connects             |
| `session_start`  | —                                                                                     | New app connects (clear state) |
| `app_status`     | `{connected: boolean}`                                                                | App connects/disconnects       |
| All app messages | (forwarded as-is)                                                                     | App sends anything             |

## Snapshot & Regression Testing

DevLens supports a baseline comparison workflow:

```
1. Take baseline snapshot (known good state)
   └── Saved to data/baseline_*.json

2. Make changes, run app

3. Take new snapshot
   └── Saved to data/snapshot_*.json

4. Diff with baseline
   └── Deep recursive diff (max depth 10)
   └── Volatile patterns filtered (RTK Query timestamps, loading states)
   └── Changes marked as "expected" or "unexpected"

5. Generate HTML report
   └── Tabs: Baseline / Snapshot / Diff
   └── Color-coded: green (pass), yellow (expected), red (unexpected)
   └── Expandable JSON trees
```

**Volatile patterns** (automatically filtered from diffs):

- `.fulfilledTimeStamp`, `.startedTimeStamp`, `.requestId`
- `.status`, `.subscriptions.*`, `.timestamp`, `.lastUpdated`
- `.isLoading`, `.isUninitialized`

## Development Workflow

### Dev Mode

```bash
yarn dev
```

Runs two processes via `concurrently`:

1. **Vite** — Dashboard dev server on port 8767 with hot reload
2. **tsx** — Server on port 8766 with `DEVLENS_DEV=1`

When `DEVLENS_DEV=1`, the server proxies non-API/non-WebSocket HTTP requests to Vite on 8767. WebSocket connections stay on 8766.

### Build & Install

```bash
yarn build                              # Build all three packages
cd packages/server && npm pack          # Create installable tarball
npm install -g ./rn-devlens-0.1.0.tgz  # Install CLI globally
```

The server build copies `dashboard/dist` into `server/public/` so the server can serve the dashboard as static files in production.

### MCP Registration

```bash
claude mcp add -s user devlens -- rn-devlens --mcp-only
```

Registers DevLens as an MCP server in Claude Code. Must restart Claude Code after reinstalling the package.

## Design Decisions

### Store enhancer vs middleware (Redux plugin)

Store enhancer wraps `createStore`, giving access to both `getState()` and `dispatch()`. This allows capturing state before and after dispatch in a single call, which middleware cannot do reliably.

### Shallow diff in bridge, deep diff in dashboard

The bridge computes only top-level key diffs (`prev[key] !== next[key]`) to minimize performance impact on the app. The dashboard's `FlatDiffView` does the deep recursive diff for display purposes. This keeps the bridge fast and the heavy work in the browser.

### Full action object (not just payload)

Legacy Redux actions use custom properties (`screenName`, `data`, etc.) instead of the FSA `payload` convention. The bridge sends the entire action object so all properties are visible regardless of convention.

### Bounded buffers everywhere

All storage (server stateStore, dashboard Zustand store, bridge message queue) uses bounded arrays that drop oldest entries. This prevents unbounded memory growth in long-running sessions.

### MCP-only mode

The `--mcp-only` flag creates a lightweight client that mirrors data from an existing server. This allows Claude Code to access DevLens without starting its own server, avoiding port conflicts when the developer already has the dashboard open.

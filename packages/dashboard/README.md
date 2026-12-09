# rn-devlens-dashboard

Web-based debugging dashboard for real-time monitoring of React Native apps. Connects to the dev-tools server via WebSocket and displays Redux state, network requests, navigation, console logs, and MMKV storage.

## Features

- **State tab** — Browse Redux actions (newest first), inspect payloads and state diffs, search the full state tree
- **Storage tab** — View MMKV snapshots (plain + encrypted), take snapshots on demand, search keys
- **Network tab** — Monitor HTTP requests/responses with timing, headers, and parsed JSON bodies
- **Navigation tab** — Visual navigation tree with route params, transitions history, route stack, raw JSON viewer
- **Console tab** — Live Metro/console logs with syntax highlighting, ANSI stripping, and multi-line support

## Tech Stack

| Area              | Library                              |
| ----------------- | ------------------------------------ |
| UI Framework      | React 18                             |
| Component Library | MUI v7 (dark theme)                  |
| State Management  | Zustand v5                           |
| Routing           | React Router v7                      |
| Build Tool        | Vite                                 |
| Styling           | MUI `sx` prop + Tailwind (utilities) |

## Development

```bash
# From monorepo root
yarn workspace rn-devlens-dashboard dev
```

Starts Vite dev server at http://localhost:3001 with HMR.

## Build

```bash
yarn workspace rn-devlens-dashboard build
```

Outputs to `dist/`. The server package serves this directory as a static site.

## Architecture

```
dashboard/src/
├── main.tsx              # React mount + MUI ThemeProvider
├── App.tsx               # Router, tabs, header, connection status
├── store.ts              # Zustand store (all app state)
├── types.ts              # Shared type definitions
├── theme.ts              # MUI dark theme + syntax colors
├── hooks/
│   └── useWebSocket.ts   # WebSocket connection + message parsing
├── tabs/
│   ├── StateTab.tsx       # Redux state viewer
│   ├── useStateTab.ts     # State tab logic
│   ├── MMKVTab.tsx        # MMKV storage viewer
│   ├── useMMKVTab.ts      # Storage tab logic
│   ├── NetworkTab.tsx     # HTTP request viewer
│   ├── useNetworkTab.ts   # Network tab logic
│   ├── NavigationTab.tsx  # Navigation tree + transitions
│   ├── useNavigationTab.ts
│   ├── MetroTab.tsx       # Console/Metro logs
│   ├── useMetroTab.ts
│   └── types.ts           # Tab-specific types
└── components/
    ├── JsonTree.tsx        # Recursive JSON renderer (search + focus modes)
    ├── ActionList.tsx      # Redux action list (reversed, filterable)
    ├── ResizablePanel.tsx  # Draggable panel (left or right)
    ├── SearchField.tsx     # Search input with clear button
    ├── EmptyState.tsx      # Empty state placeholder
    └── types.ts            # Component prop types
```

## Code Style

Follows the Kokoro/mobileapp conventions:

- **Types in `types.ts`** — never in implementation files
- **Logic in custom hooks** — `useStateTab.ts`, `useNetworkTab.ts`, etc.
- **No inline sx/objects/functions in JSX** — all extracted to named constants
- **Components are pure rendering** — all state and handlers come from hooks

## WebSocket

Connects to `ws://[hostname]:8766/dashboard` and handles these message types:

| Message            | Description                                |
| ------------------ | ------------------------------------------ |
| `init`             | Server sends full session state on connect |
| `action`           | New Redux action dispatched                |
| `network_request`  | HTTP request started                       |
| `network_response` | HTTP response completed                    |
| `nav_state`        | Navigation state changed                   |
| `console`          | Console log entry                          |
| `snapshot`         | MMKV snapshot data                         |
| `metro_event`      | Metro bundler event                        |
| `app_status`       | App connected/disconnected                 |
| `session_start`    | New app session (clears old data)          |

## Zustand Store

The dashboard maintains all state in a single Zustand store:

| Slice            | Max Size | Description                                      |
| ---------------- | -------- | ------------------------------------------------ |
| `actions`        | 500      | Redux actions with payloads + state diffs        |
| `networkEntries` | 200      | HTTP request/response pairs                      |
| `navHistory`     | 100      | Navigation transitions (from → to + action type) |
| `consoleEntries` | 500      | Console log entries                              |
| `snapshot`       | 1        | Latest MMKV snapshot                             |

## Screenshots

### State Tab

Redux action list (left), action detail or full state tree (right) with search.

### Navigation Tab

Transitions (top-left), route stack (bottom-left), visual nav tree (center), raw JSON (right panel, toggleable).

### Console Tab

Syntax-highlighted logs with object inspection, error highlighting, and ANSI-stripped output.

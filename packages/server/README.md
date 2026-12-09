# rn-devlens

Central hub that connects the mobile app, web dashboard, and Claude Code (MCP). Handles WebSocket multiplexing, session management, state snapshots, diffing, and provides 14 MCP tools for AI-assisted debugging.

## Features

- **WebSocket hub** — Multiplexes app ↔ dashboard connections
- **Session store** — In-memory storage with size limits (500 actions, 200 requests, 500 console entries)
- **Snapshot & diff** — File-based snapshots with deep comparison and volatile pattern filtering
- **HTML reports** — Visual diff reports that open in the browser
- **Metro log reader** — Reads Metro bundler logs from JSONL file
- **REST API** — JSON endpoints for state, actions, requests, navigation, console
- **MCP server** — 14 tools accessible by Claude Code via stdio
- **CLI** — `rn-devlens` command with flags for different modes

## Installation

```bash
# Global (recommended)
npm install -g rn-devlens

# From source (development)
yarn install && yarn build
```

## Usage

### Start everything (Dashboard + WebSocket + MCP)

```bash
yarn dev
# or after build:
node packages/server/bin/dev-tools.mjs
```

Dashboard opens at http://localhost:8766. WebSocket listens on the same port.

### CLI Flags

| Flag             | Description                                   |
| ---------------- | --------------------------------------------- |
| `--no-dashboard` | Don't auto-open the browser                   |
| `--mcp-only`     | Only start the MCP server (no WebSocket/HTTP) |

### MCP-only mode (for Claude Code)

```bash
node packages/server/bin/dev-tools.mjs --mcp-only
```

## MCP Integration

```bash
claude mcp add dev-tools -- rn-devlens --no-dashboard
```

> **Smart port handling:** If port 8766 is already in use (e.g., `rn-devlens` is running), the MCP process connects to the existing server as a WebSocket client. All MCP tools work transparently — they read from the shared session data.

### MCP Tools

#### Snapshot & State

| Tool                 | Description                                     | Key Parameters                                       |
| -------------------- | ----------------------------------------------- | ---------------------------------------------------- |
| `take_snapshot`      | Capture Redux + MMKV state from the running app | `name?` — snapshot label                             |
| `save_baseline`      | Save latest snapshot as baseline for diffing    | `name?` — baseline label                             |
| `diff_with_baseline` | Take snapshot and diff against baseline         | `expected_keys?` — keys where changes are expected   |
| `generate_report`    | Generate HTML diff report and open in browser   | `baseline_name?`, `snapshot_name?`, `expected_keys?` |
| `get_snapshot_data`  | Get a specific key from the latest snapshot     | `key` — e.g. `"stress"`, `"persist:user"`            |
| `query_state`        | Query live Redux state at a dot-path            | `path` — e.g. `"persisted.user.email"`               |

#### Redux

| Tool                  | Description                                 | Key Parameters                            |
| --------------------- | ------------------------------------------- | ----------------------------------------- |
| `list_recent_actions` | List recent dispatched actions              | `limit?` (default 20), `pattern?` (regex) |
| `get_action_detail`   | Get full payload + state diff for an action | `index` — 0 = most recent                 |

#### Navigation

| Tool            | Description                                      |
| --------------- | ------------------------------------------------ |
| `get_nav_state` | Get current React Navigation tree + active route |

#### Network

| Tool                    | Description               | Key Parameters                                          |
| ----------------------- | ------------------------- | ------------------------------------------------------- |
| `list_network_requests` | List recent HTTP requests | `limit?`, `pattern?` (URL regex), `status?` (HTTP code) |

#### Metro Bundler

| Tool               | Description                         | Key Parameters                                                   |
| ------------------ | ----------------------------------- | ---------------------------------------------------------------- |
| `get_metro_logs`   | Get Metro logs from current session | `level?`, `pattern?` (regex), `limit?`, `since?` (ISO timestamp) |
| `get_metro_errors` | List all Metro errors               | —                                                                |
| `get_metro_status` | Check Metro running status + counts | —                                                                |
| `clear_logs`       | Clear Metro event buffer            | —                                                                |

## REST API

Available at `http://localhost:8766/api/`:

| Endpoint            | Description              |
| ------------------- | ------------------------ |
| `GET /api/state`    | Current Redux state      |
| `GET /api/actions`  | Recent actions list      |
| `GET /api/requests` | Recent network requests  |
| `GET /api/nav`      | Current navigation state |
| `GET /api/console`  | Console log entries      |

## WebSocket Protocol

The server listens on a single port (8766) with path-based routing:

| Path         | Client        | Direction                                                       |
| ------------ | ------------- | --------------------------------------------------------------- |
| `/bridge`    | Mobile app    | App → Server (state updates) + Server → App (snapshot requests) |
| `/dashboard` | Web dashboard | Server → Dashboard (broadcasts) + Dashboard → Server (commands) |

### App → Server Messages

| Type                 | Description                                   |
| -------------------- | --------------------------------------------- |
| `action`             | Redux action dispatched (includes state diff) |
| `network_request`    | HTTP request started                          |
| `network_response`   | HTTP response received                        |
| `console`            | Console log/warn/error/info/debug             |
| `nav_state`          | Navigation state changed                      |
| `saga_effect`        | Saga effect lifecycle event                   |
| `snapshot_result`    | Response to snapshot request                  |
| `query_state_result` | Response to state query                       |

### Server → App Messages

| Type               | Description                            |
| ------------------ | -------------------------------------- |
| `request_snapshot` | Request MMKV snapshot from the app     |
| `query_state`      | Request Redux state at a specific path |

## Data Directory

Snapshots and metro logs are stored in `./data/` (relative to CWD):

```
data/
├── snapshot-<timestamp>.json     # State snapshots
├── baseline-<name>.json          # Baselines for diffing
├── report-<timestamp>.html       # Generated HTML diff reports
└── metro-events.jsonl            # Metro bundler log events
```

## Architecture

```
                    ┌─────────────────────────────────────┐
                    │          dev-tools-server            │
                    │                                     │
  App (bridge) ────>│  WebSocket Hub ──> State Store      │──── Dashboard(s)
                    │       │                │            │
                    │       v                v            │
  Claude Code <────>│  MCP Server     Snapshot I/O       │
    (stdio)         │       │           │                │
                    │       v           v                │
                    │  Tool Handlers ──> Diff Engine     │
                    │                    │                │
                    │                    v                │
                    │              HTML Report Gen        │
                    └─────────────────────────────────────┘
```

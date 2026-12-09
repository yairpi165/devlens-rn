# RN DevLens

[![CI](https://github.com/yairpi165/devlens-rn/actions/workflows/ci.yml/badge.svg)](https://github.com/yairpi165/devlens-rn/actions/workflows/ci.yml)

Real-time debugging toolkit for React Native apps. Replaces Reactotron with a purpose-built solution that includes a web dashboard, MCP integration for AI-assisted debugging, and full Redux/Network/Navigation/MMKV/Analytics observability.

## Architecture

```
Mobile App (bridge)          Server                    Dashboard (web UI)
┌─────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│  Redux actions   │     │                  │     │  State viewer    │
│  Network reqs    │────>│  WebSocket hub   │────>│  Network tab     │
│  Console logs    │     │  Session store   │     │  Navigation tree │
│  Navigation      │     │  State diffing   │     │  Console logs    │
│  MMKV storage    │     │  Snapshot I/O    │     │  MMKV snapshot   │
│  Analytics       │     │  MCP server      │     │  Analytics tab   │
└─────────────────┘     └──────────────────┘     └──────────────────┘
                              │
                              │ stdio
                              v
                        ┌──────────────────┐
                        │  Claude Code      │
                        │  (MCP client)     │
                        └──────────────────┘
```

## Packages

| Package                                                | Description                                                  | Docs                                             |
| ------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------ |
| [`rn-devlens-bridge`](packages/bridge/README.md)       | React Native bridge — captures app state and sends to server | [Bridge README](packages/bridge/README.md)       |
| [`rn-devlens-shared`](packages/shared/README.md)       | Protocol types + StateStore (private, not published)         | —                                                |
| [`rn-devlens-mcp`](packages/mcp/README.md)             | 15 MCP tools for AI-assisted debugging                       | —                                                |
| [`rn-devlens`](packages/server/README.md)              | WebSocket hub + REST API + CLI                               | [Server README](packages/server/README.md)       |
| [`rn-devlens-dashboard`](packages/dashboard/README.md) | Web-based debugging dashboard (private, not published)       | [Dashboard README](packages/dashboard/README.md) |

## Quick Start

### Prerequisites

| Requirement       | Install                                              | Check     |
| ----------------- | ---------------------------------------------------- | --------- |
| **Node.js** >= 18 | [nodejs.org](https://nodejs.org) or `nvm install 18` | `node -v` |
| **Yarn**          | `npm install -g yarn`                                | `yarn -v` |

### Installation

There are three things to install:

#### 1. Server + Dashboard (global)

```bash
npm install -g rn-devlens
```

This gives you the `rn-devlens` CLI command globally.

#### 2. Bridge (in your React Native project)

```bash
cd your-rn-project
yarn add -D rn-devlens-bridge
```

#### 3. MCP (for Claude Code)

```bash
claude mcp add -s user devlens -- rn-devlens --mcp-only
```

> Requires step 1 — the MCP uses the globally installed `rn-devlens` binary.

#### Development (from source)

```bash
git clone <repo-url>
cd rn-devlens
yarn install
yarn build
```

### Run

A single command starts everything — Dashboard, WebSocket server, and MCP server. The browser opens automatically.

```bash
# If installed globally
rn-devlens

# If from source (development)
yarn dev
```

This starts:

- **Dashboard** at http://localhost:8766 (opens automatically)
- **WebSocket** on the same port (app connects to `ws://localhost:8766/bridge`)
- **MCP server** on stdio (available to Claude Code)

Then start the mobile app in a separate terminal:

```bash
cd ../mobileapp
yarn start
```

The dashboard will show "App Connected" once the app launches with the bridge installed.

### CLI Flags

| Flag             | Description                                   |
| ---------------- | --------------------------------------------- |
| `--no-dashboard` | Start server without opening the browser      |
| `--mcp-only`     | Only start the MCP server (no WebSocket/HTTP) |

## Connecting a physical device

The bridge reads the Metro-served `scriptURL` to pick a host, so Wi-Fi and simulators/emulators work with zero config. The only case that needs help is **USB-only** (no Wi-Fi) — and it's only fixable automatically for Android.

| Platform         | How it works                                             | Developer setup                                                  |
| ---------------- | -------------------------------------------------------- | ---------------------------------------------------------------- |
| iOS Simulator    | `scriptURL` → `localhost`                                | none                                                             |
| Android Emulator | `scriptURL` → `10.0.2.2` resolves to host Mac            | none                                                             |
| Android USB      | `adb reverse tcp:8766 tcp:8766` runs automatically       | none (adb ships with Android SDK)                                |
| iOS Wi-Fi        | `scriptURL` contains Mac's LAN IP                        | none                                                             |
| Android Wi-Fi    | `scriptURL` contains Mac's LAN IP                        | none                                                             |
| **iOS USB-only** | ⚠️ No automatic fix — iOS has no device → Mac forwarding | Connect the iPhone to Wi-Fi too (it can share Wi-Fi + USB cable) |

**Why iOS USB-only isn't automated**: iOS does not expose a standard way to forward TCP from the device to the Mac (`iproxy` forwards Mac → Device, not the reverse). The simplest workaround is to keep the iPhone on the same Wi-Fi network as the Mac — Xcode's USB build path still works for deployment, and the bridge uses the Wi-Fi reachable LAN IP from `scriptURL`.

Nothing to add in the consumer app — no `host` option in `connectDevTools`, no `metro.config.js` change.

## Mobile App Integration

### 1. Install the bridge

```bash
yarn add -D rn-devlens-bridge
```

### 2. Initialize early (before store)

```typescript
// index.js or app entry
if (__DEV__) {
  require('rn-devlens-bridge').initDevTools()
}
```

### 3. Connect to store

```typescript
// store/index.ts
const devTools = __DEV__
  ? require('rn-devlens-bridge').connectDevTools({
      port: 8766,
      mmkvPlain: { getAllKeys: () => storage.getAllKeys(), getString: (k) => storage.getItem(k) },
      mmkvEncrypted: {
        getAllKeys: () => encrypted.getAllKeys(),
        getString: (k) => encrypted.getItem(k),
      },
    })
  : null

const store = configureStore({
  enhancers: (defaults) => (devTools ? [devTools.enhancer, ...defaults] : defaults),
})

export { devTools }
```

### 4. Track navigation

```typescript
// RootNavigator.tsx
if (__DEV__) devTools?.trackNavigation(navigationRef)
```

### 5. Capture analytics events (optional)

To populate the **Analytics** tab and the `list_analytics_events` MCP tool, route your app's analytics chokepoint through `wrapAnalytics`. It forwards to your real tracker first (so analytics behavior is unchanged), then reports the event to DevLens. In production `devTools` is `null`, so this is a no-op.

```typescript
// wherever your app fires analytics (a single track/logEvent chokepoint)
const rawLogEvent = (name: string, props?: Record<string, unknown>) => {
  /* your existing tracker: Mixpanel / Firebase / Segment / ... */
}

// route every event through the wrapper in dev
export const logEvent = devTools ? devTools.wrapAnalytics(rawLogEvent) : rawLogEvent
```

## MCP Integration (Claude Code)

```bash
claude mcp add -s user devlens -- rn-devlens --mcp-only
```

That's it. This registers the MCP server in your Claude Code config.

> **Smart port handling:** If the dashboard server is already running on port 8766, the MCP process automatically connects to it as a client instead of crashing. This means you can run `rn-devlens` in one terminal and use Claude Code's MCP tools in another — they share the same session data.

This gives Claude access to 15 debugging tools. See [Server README](packages/server/README.md#mcp-tools) for the full tool list.

## Scripts

| Command                | Description                                      |
| ---------------------- | ------------------------------------------------ |
| `yarn build`           | Build all packages (bridge → dashboard → server) |
| `yarn build:bridge`    | Build bridge only                                |
| `yarn build:dashboard` | Build dashboard only                             |
| `yarn build:server`    | Build server only                                |
| `yarn dev`             | Start server in dev mode (auto-reloads)          |
| `yarn clean`           | Remove all `dist/` directories                   |

## Ports

| Port | Service                                                |
| ---- | ------------------------------------------------------ |
| 8766 | Dashboard (HTTP) + WebSocket (`/bridge`, `/dashboard`) |

## Project Structure

```
rn-devlens/
├── package.json              # Monorepo root (Yarn workspaces)
├── tsconfig.base.json        # Shared TypeScript config
├── packages/
│   ├── shared/               # Protocol types + StateStore (private)
│   │   └── src/
│   │       ├── types.ts      # All protocol types (wire + domain)
│   │       └── store/        # StateStore singleton + circular buffers
│   ├── bridge/               # React Native bridge library
│   │   └── src/
│   │       ├── index.ts      # initDevTools() + connectDevTools()
│   │       ├── transport.ts  # WebSocket transport with reconnect + scriptURL detection
│   │       └── plugins/      # Redux, Network, Console, Navigation, MMKV, Saga, Analytics
│   ├── mcp/                  # 15 MCP tools for AI-assisted debugging
│   │   └── src/
│   │       ├── tools/        # One file per tool + index.ts registry
│   │       ├── report/       # HTML report generation
│   │       ├── store/        # diff.ts, snapshots.ts
│   │       └── ws/           # remoteClient.ts (--mcp-only mode)
│   ├── server/               # WebSocket hub + REST API + CLI
│   │   └── src/
│   │       ├── index.ts      # CLI entry point + port forwarding setup
│   │       ├── ws/           # WebSocket server (DevLensServer class)
│   │       ├── store/        # Session store
│   │       ├── metro/        # Metro bundler log reader
│   │       ├── portForwarding.ts  # adb reverse for Android USB
│   │       └── dashboard/    # Express static + REST API
│   └── dashboard/            # Web UI (React + MUI + Zustand, private)
│       └── src/
│           ├── App.tsx
│           ├── tabs/         # State, Storage, Network, Navigation, Console, Analytics
│           ├── components/   # JsonTree, ActionList, ResizablePanel, etc.
│           └── hooks/        # useWebSocket
└── data/                     # Snapshots, baselines, metro logs (gitignored)
```

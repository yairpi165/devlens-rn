# rn-devlens-bridge

React Native bridge that captures app runtime data and streams it to the dev-tools server via WebSocket.

## What it captures

| Plugin         | Data                                           | How                          |
| -------------- | ---------------------------------------------- | ---------------------------- |
| **Redux**      | Actions, state diffs, current state            | Store enhancer               |
| **Saga**       | Effect lifecycle (start, resolve, reject)      | Saga monitor                 |
| **Network**    | Fetch + XHR requests/responses                 | Global patching              |
| **Console**    | log, warn, error, info, debug                  | Console patching             |
| **Navigation** | Route changes, full nav tree, action inference | NavigationContainer listener |
| **MMKV**       | Key-value snapshots (plain + encrypted)        | On-demand via adapter        |

## Installation

```bash
yarn add rn-devlens-bridge
```

Peer dependency: `react-native >= 0.70`

## Usage

### Two-phase initialization

The bridge uses a two-phase init to capture console logs and network requests as early as possible — before the Redux store is created.

#### Phase 1: Early init (app entry)

```typescript
// index.js — as early as possible
if (__DEV__) {
  require('rn-devlens-bridge').initDevTools()
}
```

This immediately patches `console.*` and `fetch`/`XMLHttpRequest` so no logs or network requests are missed during startup.

#### Phase 2: Connect to store

```typescript
// store/index.ts
import { connectDevTools } from 'rn-devlens-bridge'

const devTools = __DEV__
  ? connectDevTools({
      port: 8766,
      mmkvPlain: {
        getAllKeys: () => storage.getAllKeys(),
        getString: (key) => storage.getItem(key),
      },
      mmkvEncrypted: {
        getAllKeys: () => encryptedStorage.getAllKeys(),
        getString: (key) => encryptedStorage.getItem(key),
      },
    })
  : null

// Use the enhancer when configuring the store
const store = configureStore({
  enhancers: (defaults) => (devTools ? [devTools.enhancer, ...defaults] : defaults),
})

export { devTools }
```

#### Track navigation

```typescript
// RootNavigator.tsx
import { devTools } from 'app/store'

const onNavigationReady = () => {
  if (__DEV__) {
    devTools?.trackNavigation(navigationRef)
  }
}
```

## API

### `initDevTools(options?)`

Early initialization. Patches console and network interceptors.

| Option | Type     | Default                                  | Description     |
| ------ | -------- | ---------------------------------------- | --------------- |
| `host` | `string` | `10.0.2.2` (Android) / `localhost` (iOS) | Server hostname |
| `port` | `number` | `8766`                                   | Server port     |

### `connectDevTools(options)`

Full initialization. Reuses the transport from `initDevTools`, adds Redux + Saga monitoring.

| Option          | Type                        | Required | Description                 |
| --------------- | --------------------------- | -------- | --------------------------- |
| `port`          | `number`                    | No       | Server port (default: 8766) |
| `host`          | `string`                    | No       | Server hostname             |
| `mmkvPlain`     | `{ getAllKeys, getString }` | No       | Plain MMKV adapter          |
| `mmkvEncrypted` | `{ getAllKeys, getString }` | No       | Encrypted MMKV adapter      |

Returns a `DevToolsInstance`:

| Property               | Type                  | Description                                     |
| ---------------------- | --------------------- | ----------------------------------------------- |
| `enhancer`             | `StoreEnhancer`       | Redux store enhancer — pass to `configureStore` |
| `sagaMonitor`          | `SagaMonitor`         | Saga monitor — pass to `createSagaMiddleware`   |
| `trackNavigation(ref)` | `(ref) => () => void` | Starts tracking navigation, returns unsubscribe |
| `disconnect()`         | `() => void`          | Closes WebSocket connection                     |

## Transport

- Protocol: WebSocket (`ws://host:port/bridge`)
- Auto-reconnect: 3 second interval
- Message queue: Up to 200 messages buffered while disconnected
- Safe serialization: Handles circular refs, functions, symbols, BigInt
- ANSI stripping: Removes terminal color codes from console output
- Truncation: Objects > 50KB are truncated with a warning

## Message Types

| Type                 | Direction    | Payload                                         |
| -------------------- | ------------ | ----------------------------------------------- |
| `action`             | App → Server | Redux action + state diff                       |
| `network_request`    | App → Server | URL, method, headers, body                      |
| `network_response`   | App → Server | Status, headers, body, duration                 |
| `console`            | App → Server | Level, args, timestamp                          |
| `nav_state`          | App → Server | Full nav tree + current route + inferred action |
| `saga_effect`        | App → Server | Effect type, status, description                |
| `snapshot_result`    | App → Server | MMKV key-value data                             |
| `query_state_result` | App → Server | Requested state path + value                    |
| `request_snapshot`   | Server → App | Trigger MMKV snapshot                           |
| `query_state`        | Server → App | Request state at path                           |

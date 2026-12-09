# P0-01: Reject unknown WebSocket paths

|              |        |
| ------------ | ------ |
| Requirements | F-1    |
| Depends on   | –      |
| Status       | design |

## Goal

The server accepts WebSocket upgrades only on `/bridge` and `/dashboard`. Any other path is refused during the HTTP handshake with `404`, before a socket exists. This task also adds the hook that P0-02 (localhost and Origin check), P0-03 (session token) and P0-04 (device approval) will extend.

## Current behaviour

- `packages/server/src/ws/DevLensServer.ts:44` creates `new WebSocketServer({ server: httpServer })`, which accepts every upgrade on every path.
- `DevLensServer.ts:64-70` compares `req.url` to `'/bridge'` with exact string equality. **Anything else becomes a dashboard**, including `/`, `/foo` and the Vite HMR socket. A dashboard socket immediately receives the full session (`sendDashboardInit`: actions, requests with headers, state, snapshot with encrypted MMKV) and can send `request_snapshot`.
- Exact matching on `req.url` also means `/bridge?x=1` is treated as a dashboard. P0-03 will need query strings, so this has to change now.

Clients and their paths (all valid after this task):

| Client                   | URL                               | Source                                                        |
| ------------------------ | --------------------------------- | ------------------------------------------------------------- |
| Bridge (app)             | `ws://<host>:<port>/bridge`       | `bridge/src/transport.ts:37`                                  |
| Dashboard (browser)      | `ws://<hostname>:8766/dashboard`  | `dashboard/src/hooks/useWebSocket.ts:8`                       |
| MCP remote client        | `ws://localhost:<port>/dashboard` | `mcp/src/ws/remoteClient.ts:119`                              |
| Integration test clients | `/bridge`, `/dashboard`           | `server/src/__tests__/integration/helpers/wsClient.ts:59,171` |

## Design

### Approach

Route resolution moves into a pure function. `WebSocketServer` gets a `verifyClient` callback that refuses any upgrade whose route resolves to `null`. The `connection` handler uses the same function to choose bridge or dashboard.

Alternatives considered:

- _Close with code 1008 inside the `connection` handler._ Rejected: the handshake has already succeeded, and the socket briefly exists. It also gives P0-02/P0-03 no pre-handshake place to reject.
- _`noServer: true` plus a manual `httpServer.on('upgrade')` handler._ This gives the most control, but it rewrites the server construction and every unit-test mock of `WebSocketServer`. `verifyClient` gives the same result (an HTTP status before the handshake) with a small change. We can revisit this if P0-04 needs async approval that `verifyClient` cannot express. `verifyClient` does support async callbacks, so that is not expected.

### Interfaces

New file `packages/server/src/ws/routes.ts`:

```ts
import type { WsRoute } from './types.js'

/**
 * Maps an upgrade request URL to a route. The query string and a single
 * trailing slash are ignored. Returns null for unknown paths and unparsable URLs.
 */
export function resolveWsRoute(url: string | undefined): WsRoute | null
```

New type in `packages/server/src/ws/types.ts`. This file is new, because the project rule keeps types out of implementation files:

```ts
export type WsRoute = 'bridge' | 'dashboard'
```

Constants in `packages/server/src/ws/constants.ts`:

```ts
import { BRIDGE_WS_PATH, DASHBOARD_WS_PATH } from 'rn-devlens-shared'
export const BRIDGE_PATH = BRIDGE_WS_PATH // existing
export const DASHBOARD_PATH = DASHBOARD_WS_PATH // new
export const UNKNOWN_PATH_STATUS = 404 // new
```

Rules for `resolveWsRoute`:

| Input                                                                  | Result        |
| ---------------------------------------------------------------------- | ------------- |
| `/bridge`, `/bridge/`, `/bridge?token=abc`                             | `'bridge'`    |
| `/dashboard`, `/dashboard/`, `/dashboard?x=1`                          | `'dashboard'` |
| `/`, `''`, `undefined`, `/foo`, `/bridge/extra`, `/BRIDGE`, `//bridge` | `null`        |

Parsing: `new URL(url, 'http://localhost').pathname`, inside try/catch (an invalid URL returns `null`). Strip one trailing `/` if the pathname is longer than 1, then compare case-sensitively to `BRIDGE_PATH` / `DASHBOARD_PATH`.

### `DevLensServer` changes

```ts
this.wss = new WebSocketServer({
  server: httpServer,
  verifyClient: (info, done) => {
    if (resolveWsRoute(info.req.url) === null) {
      console.error(`${LOG_PREFIX} Rejected WebSocket upgrade on unknown path: ${info.req.url}`)
      done(false, UNKNOWN_PATH_STATUS, 'Not Found')
      return
    }
    done(true)
  },
})
```

In the `connection` handler, replace the `if (path === BRIDGE_PATH)` branch with:

```ts
const route = resolveWsRoute(req.url)
if (route === 'bridge') this.handleBridgeConnection(ws)
else if (route === 'dashboard') this.handleDashboardConnection(ws)
else ws.close(1008, 'Unknown path') // defensive: verifyClient should have refused it
```

Log the path with `JSON.stringify(url).slice(0, 200)` so a hostile URL cannot inject control characters or flood the log.

### Dev mode (Vite HMR)

When `yarn dev` runs, the server proxies dashboard HTTP to Vite on 8767 (`server/src/dashboard/serve.ts:66-80`). If the browser loads the dashboard from 8766, Vite's HMR client may try to open its WebSocket on 8766 at `/`. Today that socket silently becomes a fake "dashboard". After this task it is refused, so HMR would break. Fix: in `packages/dashboard/vite.config.ts` set `server.hmr.clientPort: 8767`, so HMR always goes straight to Vite. Step 6 verifies this by hand.

## Files

| File                                                            | Change                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `packages/server/src/ws/types.ts`                               | new: `WsRoute` type                                                             |
| `packages/server/src/ws/routes.ts`                              | new: `resolveWsRoute`                                                           |
| `packages/server/src/ws/__tests__/routes.test.ts`               | new: table-driven unit tests                                                    |
| `packages/server/src/ws/constants.ts`                           | modified: add `DASHBOARD_PATH`, `UNKNOWN_PATH_STATUS`                           |
| `packages/server/src/ws/DevLensServer.ts`                       | modified: `verifyClient`, route via `resolveWsRoute`                            |
| `packages/server/src/__tests__/integration/unknownPath.test.ts` | new: real-socket rejection tests                                                |
| `packages/server/src/__tests__/integration/helpers/wsClient.ts` | modified only if a helper for raw connection attempts is needed (see Tests)     |
| `packages/server/src/__tests__/wsServer.test.ts`                | modified: unknown-path case in the connection handler; existing cases unchanged |
| `packages/dashboard/vite.config.ts`                             | modified: `server.hmr.clientPort`                                               |

## Steps

1. Write `routes.test.ts` with every row of the rules table. Run it and watch it fail.
2. Add `ws/types.ts` and the constants, then implement `resolveWsRoute`. Unit tests pass.
3. Write `unknownPath.test.ts`: start a real server (`startTestServer()` from `helpers/serverLifecycle.ts`) and assert the cases under Tests. Watch it fail.
4. Change `DevLensServer`: add `verifyClient` and switch the connection routing to `resolveWsRoute`. Integration tests pass.
5. Update `wsServer.test.ts`: a connection with `url: '/foo'` reaching the handler is closed with 1008 and never added as a dashboard (it must not receive `init`).
6. Set the Vite `hmr.clientPort`. Manual check: run `yarn dev`, open `http://localhost:8766`, edit a dashboard component, and confirm hot reload works and the server log shows no rejected upgrades.
7. Run `yarn test` and `yarn tsc` for all packages.

## Tests

**Unit, `routes.test.ts`:** `it.each` over the rules table, plus `undefined` and a malformed URL (`'http://['`).

**Integration, `unknownPath.test.ts`**, with a real server and real `ws` clients:

- connecting to `/foo` fails with an `unexpected-response` event whose status code is `404`;
- connecting to `/` fails with `404`;
- connecting to `/bridge?token=x` succeeds, and a dashboard connected at the same time receives `session_start`;
- connecting to `/dashboard/` succeeds and receives `init`;
- after a rejected attempt, the existing dashboard has received no extra messages, and `isAppConnected()` is unchanged.

**Unit, `wsServer.test.ts`:** the defensive 1008 branch (step 5).

## Acceptance criteria

- [ ] An upgrade to any path other than `/bridge` or `/dashboard` (with an optional trailing slash and query string) gets HTTP 404, and no socket is created.
- [ ] A rejected upgrade never receives `init` or any session data.
- [ ] `/bridge?…` is treated as a bridge connection.
- [ ] Bridge, dashboard and MCP remote client connect exactly as before (all existing tests pass unchanged).
- [ ] `yarn dev` hot reload still works (manual check, step 6).
- [ ] New code follows the repo rules: types in `types.ts`, constants in `constants.ts`, files under 200 lines.

## Out of scope

- Localhost-only dashboard and the Origin check (P0-02).
- Session token (P0-03).
- Bridge LAN approval (P0-04).
- Changing which interfaces the HTTP server binds to.

## Risks / open questions

- **Vite HMR path is unverified.** It depends on how the Vite client resolves its socket host behind the proxy. Step 6 confirms the fix. If HMR used a path we did not expect, add it to neither route and keep the `clientPort` fix.
- `verifyClient` is a legacy-style hook in `ws`. It is still supported in ws v8 (the version in use). If P0-02 to P0-04 outgrow it, switch to `noServer` plus an `upgrade` handler in that task, behind the same `resolveWsRoute`.

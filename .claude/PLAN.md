# DevLens — Feature Roadmap

## Context

DevLens is a real-time RN debugging suite (bridge → server → dashboard/MCP). This plan adds new features to make it a complete replacement for Flipper + Reactotron. Inspired by Rozenite (Callstack), Flashlight (BAM), and Reactotron.

---

## Shipped

- **Analytics Tab** (RND-35795, PR #18). Captures the analytics events the app fires and shows them in a dedicated dashboard tab alongside a computed session-stats panel; also exposes them to Claude via the `list_analytics_events` MCP tool.
  - Bridge: `analyticsPlugin` + `instance.wrapAnalytics(fn)`. The app routes its single analytics chokepoint through the wrapper; it forwards to the real tracker first, then reports the event. No-op in production.
  - Shared: `AnalyticsEventPayload` + a bounded `analyticsEvents` buffer (max 500) on `StateStore`.
  - Server: routes the `analytics` message and includes `analyticsEvents` in the dashboard `init` payload.
  - Dashboard: analytics store slice + `AnalyticsTab` (searchable event list + `computeSessionStats`).
  - This was Feature 1 of the RND-35795 design. Feature 2 of that design (state actions) maps to "Dispatch / State Write" below and is not built yet.

---

## Priority Order

| #   | Feature                                | Complexity | Native Module?             |
| --- | -------------------------------------- | ---------- | -------------------------- |
| 1   | Export Button (per tab)                | S          | No                         |
| 2   | Dispatch / State Write                 | M          | No                         |
| 3   | Time-Travel Debugging                  | M          | No                         |
| 4   | Deep Link Testing                      | S          | No                         |
| 5   | Native Events Tab (Tier 1)             | M          | No                         |
| 6   | Controls Panel (Feature Flags)         | M          | No                         |
| 7   | Performance Tab (Flashlight-like)      | L          | Phase A: No / Phase B: Yes |
| 8   | Layout Tab (Component Tree)            | L          | No (React DevTools hook)   |
| 9   | File System Browser                    | M          | Needs bridge plugin        |
| 10  | Require Profiler (Startup Flame Graph) | L          | Needs Metro integration    |

Native Log Streaming (NSLog/Logcat) deferred — requires Turbo Module.

---

## Feature 1: Export Button (per tab)

**Dashboard only — no bridge/server changes.**

New component `ExportButton.tsx`:

- Accepts `getExportData()` callback + `filename`
- Uses `Blob` + `URL.createObjectURL` + `<a download>` for JSON download
- State tab gets a dropdown menu: "Export Actions" / "Export State" / "Export All"

| Tab        | Export data                                |
| ---------- | ------------------------------------------ |
| State      | `{ actions, currentState, exportedAt }`    |
| Network    | `{ requests: NetworkEntry[], exportedAt }` |
| Console    | `{ entries: ConsoleEntry[], exportedAt }`  |
| Navigation | `{ history, currentState, exportedAt }`    |
| Storage    | `{ mmkv, exportedAt }`                     |

**Files:**

- `components/ExportButton.tsx` (new)
- Each tab file — add ExportButton to toolbar

---

## Feature 2: Dispatch / State Write

> Designed in full under RND-35795 (Feature 2): dispatch an arbitrary Redux action AND direct path set/delete (`@@devlens/SET_STATE` / `@@devlens/DELETE_STATE`) via a wrapped reducer, from both the dashboard and MCP (`dispatch_action`, `set_state`, `delete_state`), with a round-trip ack carrying the resulting diff. Not built yet. The sketch below is the original, lighter version.

Dispatch Redux actions from the dashboard or MCP.

### New message types

```
Server → App:   dispatch_action  { action, requestId }
App → Server:   dispatch_result  { requestId, success, error? }
```

### Bridge

- `reduxPlugin.ts` — add `transport.onMessage` handler for `dispatch_action`
- Calls `store.dispatch(action)` wrapped in try/catch
- Sends `dispatch_result` back

### Server

- `ws/server.ts` — forward `dispatch_action` from dashboard→app, `dispatch_result` back
- `mcp/tools.ts` — new `dispatch_action` MCP tool

### Dashboard

- New `DispatchPanel.tsx` — JSON textarea + Dispatch button + result feedback
- Add as third sub-tab in State tab right panel: "Action Detail" | "State Tree" | **"Dispatch"**
- Handle `dispatch_result` in WebSocket hook

State write deferred — complex with Redux. Action dispatch covers most use cases.

---

## Feature 3: Time-Travel Debugging

We already send full state per action — use it for time-travel.

### Dashboard

- Add "Jump to State" button on each action in the list
- Clicking sends `dispatch_action` with a special `__DEVTOOLS_JUMP_TO_STATE__` action
- The reducer restores the state snapshot from that action
- Show "time-traveling" indicator when not at latest state

### Bridge

- `reduxPlugin.ts` — handle `__DEVTOOLS_JUMP_TO_STATE__` by replacing store state via `store.replaceReducer` trick or a dev-only root reducer wrapper
- Send `full_state` after jump so dashboard syncs

### Depends on

- Feature 2 (Dispatch) for the server→app message path

---

## Feature 4: Deep Link Testing

Add deep link input to Navigation tab — send links from the dashboard to the app.

### New message type

```
Server → App:   open_deep_link  { url }
```

### Bridge

- New handler in `navigationPlugin.ts` — calls `Linking.openURL(url)` on the app side

### Dashboard

- Add URL input + "Open" button to `NavigationTab.tsx` toolbar
- Recent deep links history (local state)
- MCP tool: `open_deep_link` for Claude to test navigation flows

---

## Feature 5: Native Events Tab (Tier 1 — JS only)

Capture lifecycle events, memory warnings, deep links using React Native APIs. No native module needed.

### New bridge plugin: `nativeEventsPlugin.ts`

Captures:

- `AppState` changes (active/background/inactive)
- `AppState` memoryWarning (iOS)
- `Linking` url events (deep links)
- Unhandled promise rejections

### Message type

```
App → Server:  native_event  { source, level, message, details?, timestamp }
source: 'lifecycle' | 'memory' | 'deeplink' | 'crash'
level: 'info' | 'warn' | 'error' | 'fatal'
```

### Server

- `stateStore` — add `nativeEvents[]` (max 500)
- Handle + broadcast in `server.ts`

### Dashboard

- New `NativeTab.tsx` — list with icons per source, color-coded by level
- Filter by source type + level + search

**Tier 2 (deferred):** Actual NSLog/Logcat streaming via Turbo Module or `react-native-app-logs` peer dep.

---

## Feature 7: Performance Tab (Flashlight-like)

Full performance monitoring — phased approach: Flashlight integration first, Turbo Module later for iOS.

### Phase A: Flashlight Server-side (Android, no app changes)

Use `@perf-profiler/e2e` + `@perf-profiler/profiler` as Node.js libraries in the DevLens server.

**Server integration:**

- Add `@perf-profiler/e2e` and `@perf-profiler/profiler` as server dependencies
- New module: `packages/server/src/perf/flashlight.ts`
- Programmatic API: `measurePerformance(bundleId, testCase)` runs profiling via ADB
- Streams metrics to stateStore → broadcasts to dashboard via WebSocket
- Captures: UI FPS, CPU %, RAM (MB), thread info — all via ADB, no app instrumentation

**Bridge plugin (JS-only): `performancePlugin.ts`**

- JS thread FPS via `requestAnimationFrame` loop (works on both iOS + Android)
- Startup timing: milestones (plugin init, bridge connect, first action, first nav)
- Send `perf_js_fps` every 1s + single `perf_startup` message
- Disabled by default — activated via `perf_start` / `perf_stop`

**Limitations:** Android only (Flashlight iOS support in development). Requires ADB connection (emulator or USB device).

### Phase B: Turbo Module (iOS + Android, independent from ADB)

Future enhancement — native module inside the app for platforms where ADB isn't available.

- iOS: `CADisplayLink` (UI FPS), `ProcessInfo` (CPU), `task_info` (RAM)
- Android: `Choreographer.FrameCallback` (UI FPS), `/proc/self/stat` (CPU), `Runtime` (RAM)
- ~200 lines native code per platform

### Phase C: Re-render Tracking (uses `__REACT_DEVTOOLS_GLOBAL_HOOK__`)

- Patch `onCommitFiberRoot` to intercept fiber commits
- Walk fiber tree, find components that re-rendered (compare with `alternate`)
- Send `perf_renders` batched every 500ms: top-N most-rendered components
- `{ renders: [{ component, count, totalDuration }], timestamp }`

### Message types

```
Server → App:      perf_start / perf_stop
App → Server:      perf_js_fps, perf_startup, perf_renders
Server internal:   perf_native_metrics (from Flashlight via ADB)
```

### Server

- `stateStore` — add `perfMetrics[]` (max 300), `perfRenders[]` (max 200), `perfStartup`
- New `perf/flashlight.ts` — wraps @perf-profiler APIs, streams to stateStore

### Dashboard

- New `PerformanceTab.tsx` — Flashlight-like real-time dashboard:
  - **FPS chart** — dual line: UI FPS (green, from Flashlight) + JS FPS (blue, from bridge)
  - **CPU chart** — line chart with % over time (from Flashlight)
  - **RAM chart** — line chart with MB over time (from Flashlight)
  - **Startup timeline** — horizontal bar with milestones (from bridge)
  - **Re-render leaderboard** — table sorted by render count (from bridge)
  - **Start/Stop toggle** — starts Flashlight profiling + bridge FPS tracking
  - Chart library: simple SVG sparklines or lightweight lib (recharts if needed)
  - Show banner when Flashlight unavailable (no ADB / iOS): "Native metrics require ADB. JS FPS available."

---

## Feature 8: Layout Tab (Component Tree)

### Bridge plugin: `layoutPlugin.ts`

**Two-phase tree capture:**

1. `get_component_tree` → returns tree with minimal data (name, type, key, childCount)
2. `get_component_detail` (on click) → returns full props + state for specific node

**Fiber traversal:**

- Access via `global.__REACT_DEVTOOLS_GLOBAL_HOOK__.getFiberRoots(rendererID)`
- Walk `child` / `sibling` pointers
- Extract: `type.name || type.displayName`, `key`, shallow props, state
- Max depth 50, truncate large values, skip internal React nodes
- Generate stable IDs for selection

**Graceful fallback:** If hook unavailable, show message "Component tree requires dev mode"

### Message types

```
Server → App:   get_component_tree { requestId }
                get_component_detail { requestId, fiberId }
App → Server:   component_tree_result { requestId, tree }
                component_detail_result { requestId, props, state }
```

### Dashboard

- New `LayoutTab.tsx`:
  - Left panel: expandable component tree (custom tree renderer)
  - Right panel: props + state as JsonTree on click
  - Search by component name
  - Refresh button

---

## Feature 6: Controls Panel (Feature Flags & Runtime Toggles)

Inspired by Rozenite's Controls plugin. Expose feature flags, env switches, and diagnostic actions in DevLens without building in-app UI.

### Bridge

- New plugin: `controlsPlugin.ts`
- App registers controls at startup:
  ```
  devTools.registerControl({ type: 'toggle', key: 'darkMode', label: 'Dark Mode', value: true })
  devTools.registerControl({ type: 'select', key: 'env', label: 'Environment', options: ['dev','staging','prod'], value: 'dev' })
  devTools.registerControl({ type: 'button', key: 'clearCache', label: 'Clear Cache' })
  ```
- **Statsig integration**: Auto-register Statsig gates as toggles (read-only display or local override)
- **Firebase Remote Config**: Auto-register config params

### Message types

```
App → Server:      controls_register  { controls: Control[] }
Server → App:      control_update     { key, value }
App → Server:      control_changed    { key, value }  // after applying
```

### Dashboard

- New panel/tab showing all registered controls as interactive widgets
- Toggle switches, dropdowns, buttons, text inputs
- Changes sent to app in real-time
- MCP tool: `list_controls`, `set_control`

---

## Feature 9: File System Browser

Browse app directories (documents, cache, temp, bundle) from the dashboard.

### Bridge

- New plugin: `fileSystemPlugin.ts`
- Uses `react-native-fs` or Expo FileSystem as peer dependency
- Handles `list_directory`, `read_file` messages
- Returns file/dir listings with size, modified date
- Supports text + image preview (base64 for small files)

### Message types

```
Server → App:   list_directory  { path, requestId }
                read_file       { path, requestId }
App → Server:   directory_result  { requestId, entries: [{name, type, size, modified}] }
                file_result       { requestId, content, mimeType }
```

### Dashboard

- New `FilesTab.tsx` — tree browser with breadcrumb navigation
- Click file → preview (text/JSON/image)
- Show common directories: Documents, Cache, Temp, Bundle

---

## Feature 10: Require Profiler (Startup Flame Graph)

Inspired by Rozenite's Require Profiler. Instruments `require()` calls to visualize module loading during startup.

### Bridge

- New plugin: `requireProfilerPlugin.ts`
- Patches `global.__r` (Metro's require function) to measure timing per module
- Records: module ID, file path, load duration, dependencies
- Sends `require_profile` message after startup stabilizes

### Dashboard

- New visualization in Performance tab or standalone sub-tab
- Interactive flame graph showing module load hierarchy
- Color-coded: red = slow (>10ms), yellow = moderate, green = fast
- Total module count, total load time, critical path

### Limitation

- Only works with Metro bundler (patches Metro's require)
- Must be initialized very early (before any app code runs)

---

## Risks & Mitigations

| Risk                                             | Mitigation                                                    |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `__REACT_DEVTOOLS_GLOBAL_HOOK__` not available   | Graceful fallback message. Features 4B + 5 degrade gracefully |
| Fiber tree circular refs                         | Extract only safe properties, never JSON.stringify raw fiber  |
| Performance overhead from FPS/re-render tracking | Disabled by default, activate on demand                       |
| Large message payloads (component tree)          | Two-phase loading, truncation, depth limits                   |
| Bridge crash                                     | Every plugin wraps ALL code in try/catch                      |

---

## Implementation Sequence

**Sprint 1:** Feature 1 (Export) + Feature 2 (Dispatch) + Feature 4 (Deep Link Testing)
**Sprint 2:** Feature 3 (Time-Travel) + Feature 5 (Native Events)
**Sprint 3:** Feature 6 (Controls/Feature Flags) + Feature 7 Phase A (Flashlight + JS FPS)
**Sprint 4:** Feature 7 Phase C (Re-renders) + Feature 8 (Layout/Component Tree)
**Sprint 5:** Feature 9 (File System) + Feature 10 (Require Profiler)
**Future:** Feature 7 Phase B (Turbo Module for iOS native metrics), Native Log Streaming (Tier 2)

---

## Key Files to Modify

| Area            | Files                                                     |
| --------------- | --------------------------------------------------------- |
| Bridge types    | `packages/bridge/src/types.ts`                            |
| Bridge plugins  | `packages/bridge/src/plugins/` (new + modify reduxPlugin) |
| Server types    | `packages/server/src/types.ts`                            |
| Server WS       | `packages/server/src/ws/server.ts`                        |
| Server store    | `packages/server/src/store/stateStore.ts`                 |
| Server MCP      | `packages/server/src/mcp/tools.ts`                        |
| Dashboard store | `packages/dashboard/src/store.ts`, `types.ts`             |
| Dashboard tabs  | `packages/dashboard/src/tabs/` (new tabs)                 |
| Dashboard App   | `packages/dashboard/src/App.tsx` (register new tabs)      |

## Verification

- Each feature testable independently via `yarn dev` (Vite + server)
- Export: click button → verify JSON file downloads with correct data
- Dispatch: type action JSON → verify state changes in State tab
- Native Events: background/foreground app → verify events appear
- Performance: enable FPS tracking → verify chart updates live
- Layout: click Refresh → verify component tree renders with correct hierarchy

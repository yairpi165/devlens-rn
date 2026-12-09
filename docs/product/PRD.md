# Witness: Product Requirements Document

|              |                          |
| ------------ | ------------------------ |
| Status       | Draft v1                 |
| Owner        | Yair Pinchasi            |
| Last updated | 2026-12-09               |
| Roadmap      | [ROADMAP.md](ROADMAP.md) |

## 1. Summary

Witness (formerly RN DevLens) is a desktop debugging app for React Native and Expo. It captures what happens inside a running app (state, network, navigation, storage, console, analytics events, native logs and performance) and shows it in one dashboard. It also gives AI coding assistants the same view through MCP.

The headline feature is the **verify loop**: an AI assistant changes code, drives the app through a flow from inside the app, captures the result, diffs it against a saved baseline, and reports pass or fail. The assistant checks its own fix instead of asking the developer to check it.

## 2. Problem

1. **Fixes from AI assistants go unverified.** Assistants can edit RN code but cannot tell whether the change worked at runtime. The developer has to rebuild, click through the flow and eyeball the result. Current MCP integrations for RN (Reactotron, Rozenite for Agents, Radon AI, Buoy, Expo MCP) expose read-only "what is happening now" data. None of them offer baseline vs. current comparison, so none can answer "did my change break anything?"
2. **Debugging tools are split up.** Since Flipper was deprecated, RN developers combine RN DevTools for network and profiling, Reactotron for Redux, a separate storage viewer and `adb logcat` in a terminal. In the State of React Native 2024 survey, 70% of developers relied mostly on `console.log` and 54% asked for better debugging.
3. **Existing tools assume one stack.** Most tools support Redux and MMKV/AsyncStorage well and everything else poorly or not at all. Expo Router, Zustand and Jotai users are left with partial coverage.
4. **Setup is high friction.** Each tool needs its own install, config and wiring code.
5. **The tools slow the app down.** Debug tools serialize large state trees, deep-clone navigation state and duplicate network capture on the JS thread. Developers end up unsure whether a slowdown comes from their app or from the tool, and test with the tool turned off to be sure. _(First-hand experience of the product owner as an RN developer.)_
6. **The UIs are read-only and hard to read.** Developers can look at state, storage and navigation but cannot act on them: no jumping to a screen, no editing a value, no adding or removing a storage key. Layouts are dense and hard to scan.
7. **RN DevTools lives in a separate window.** Breakpoints, the component tree and the profiler are in RN DevTools, and everything else is in other tools.

## 3. Target users

| Persona                                              | Need                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **RN/Expo app developer** (primary)                  | One tool that sees everything in their app, whatever libraries they use, set up in minutes                         |
| **Developer working with an AI assistant** (primary) | Their assistant (Claude Code, Cursor, Copilot, Codex, Gemini CLI…) can see runtime data and verify its own changes |
| **QA / analytics owner** (secondary)                 | Confirm analytics events fire with the right props on each screen                                                  |

## 4. Goals and non-goals

### Goals

- **G1. Stack-agnostic.** Works with any state manager, navigation library and storage through adapters, on bare RN and Expo (dev client builds fully; Expo Go for JS-only adapters).
- **G2. One install.** A desktop app (Electron) bundles the server, dashboard and MCP server. The app side is one npm package with zero-config defaults.
- **G3. AI verify loop.** Any MCP-capable assistant can capture a baseline, drive a scenario in the app, diff the result and get a structured pass/fail report.
- **G4. Assistant-neutral.** Standard MCP over stdio and Streamable HTTP, with one-click config for common clients.
- **G5. Never harm the app.** The bridge never crashes or slows the host app noticeably, and it compiles to a no-op in production.
- **G6. Secure by default.** No runtime data leaves the developer's machine or reaches unapproved devices.
- **G7. Measurably low overhead.** The bridge has a published overhead budget, enforced in CI, and the app shows its own measured overhead to the developer.
- **G8. Interactive, not read-only.** From the UI the developer can navigate to a screen, edit state, dispatch actions and change storage. The AI uses the same controls through MCP.
- **G9. Everything in one window.** React Native DevTools (breakpoints, components, profiler, memory) is embedded in the desktop app next to the other screens.

### Non-goals

- Production monitoring or crash reporting (Sentry, Expo Observe cover this).
- A UI test framework with real taps and gestures. External drivers may plug in later as an optional collector.
- Re-implementing React Native DevTools features (debugger, component tree, profiler, memory). They are embedded as-is (G9, D-8).
- Cloud sync or team accounts.
- Web or non-RN targets.

## 5. Competitive position

| Tool                | Runtime data to AI                                 | Diff / verify | Stack coverage         | Cost              |
| ------------------- | -------------------------------------------------- | ------------- | ---------------------- | ----------------- |
| Reactotron + MCP    | State, network, AsyncStorage                       | No            | Redux / MST focused    | Free              |
| Rozenite for Agents | Per-plugin, CLI-based                              | No            | Plugin ecosystem       | Free              |
| Radon AI            | Logs, network, screenshot, component tree          | No            | Any (no state/storage) | Paid              |
| Buoy                | Broad, with event timeline                         | No            | Broad                  | MCP is paid       |
| Expo MCP            | Logs, screenshot, router sitemap, taps             | No            | Expo SDK 54+           | Free              |
| **Witness**         | All of the above plus analytics, native logs, perf | **Yes**       | Adapters for any stack | Free, open source |

**Positioning:** "Your AI assistant can see your React Native app and check its own fixes."

## 6. Product requirements

Requirement IDs are referenced by roadmap tasks. Priority: **P0** must ship for v1.0, **P1** should ship, **P2** later.

### 6.1 Foundation and security (Phase 0)

| ID   | Requirement                                                                                                                                        | P   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| F-1  | Dashboard connections are accepted only from localhost, with an Origin check and a session token                                                   | P0  |
| F-2  | Bridge connections from localhost are auto-approved. LAN connections need one-click approval in the dashboard, and approved devices are remembered | P0  |
| F-3  | Sensitive headers (`Authorization`, `Cookie`, `Set-Cookie`) are redacted by default, and a setting turns this off                                  | P0  |
| F-4  | The bridge cannot throw into or alter app behaviour, including fetch results and saga execution                                                    | P0  |
| F-5  | Each network request is recorded exactly once                                                                                                      | P0  |
| F-6  | All payloads (full state, snapshots, nav state) are size-bounded                                                                                   | P0  |
| F-7  | `npm i -g rn-devlens` works with no private packages                                                                                               | P0  |
| F-8  | Server port is configurable (`--port`, `DEVLENS_PORT`), and the dashboard does not derive the server URL from `window.location`                    | P0  |
| F-9  | The protocol has a version handshake that warns on mismatch                                                                                        | P0  |
| F-10 | The MCP server reconnects to the DevLens server indefinitely                                                                                       | P1  |

### 6.1a Performance (Phases 0 and 2)

| ID   | Requirement                                                                                                                                                       | P   |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| PF-1 | Overhead budget: median added cost per state change under 1 ms and under 2% of JS thread time in the benchmark app; network capture adds under 0.5 ms per request | P0  |
| PF-2 | Benchmark harness in CI that measures PF-1 on every PR and fails when the budget is exceeded                                                                      | P0  |
| PF-3 | The bridge reports its own overhead (time spent in Witness code, bytes sent) and the UI shows it                                                                  | P0  |
| PF-4 | No periodic full-state sync. State is sent as diffs, and full state only on request or reconnect                                                                  | P0  |
| PF-5 | Streams are subscription-based: the bridge sends a data type only while a dashboard screen or MCP tool needs it                                                   | P1  |
| PF-6 | Pause and resume capture from the UI, without disconnecting                                                                                                       | P1  |
| PF-7 | Heavy work (serialization, diffing) is deferred off the interaction path (batched, idle-time)                                                                     | P1  |

### 6.2 Desktop app and UI (Phase 1)

| ID  | Requirement                                                                                                                                                                                 | P   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| D-1 | Electron app for macOS, Windows and Linux that bundles server, dashboard and MCP                                                                                                            | P0  |
| D-2 | A redesigned dashboard built around the generic data model (named state sources, named storage stores, collectors, verify panel)                                                            | P0  |
| D-3 | A "Connect AI assistant" screen that writes MCP config for Claude Code, Claude Desktop, Cursor, Windsurf, VS Code (Copilot), Codex, Gemini CLI and Zed, plus a copyable Streamable HTTP URL | P0  |
| D-4 | Device list with approval prompts (F-2) and per-device sessions                                                                                                                             | P0  |
| D-5 | Onboarding screen that detects no connected app and shows the setup snippet for the detected project type                                                                                   | P1  |
| D-6 | Signed, notarized macOS build with auto-update. Windows ships unsigned with SmartScreen instructions                                                                                        | P0  |
| D-7 | Dark and light themes                                                                                                                                                                       | P2  |
| D-8 | Embedded React Native DevTools: the desktop app discovers debug targets through Metro and shows the official DevTools frontend as a screen                                                  | P0  |
| D-9 | UI clarity standard: every screen passes a usability review (clear hierarchy, readable at a glance, empty and error states, keyboard navigation)                                            | P0  |

### 6.3 Stack-agnostic core (Phase 2)

| ID   | Requirement                                                                                                                                                                       | P   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| C-1  | `StateAdapter` interface (subscribe, getState, optional event names, write: dispatch or set at path where the library supports it)                                                | P0  |
| C-2  | `NavigationAdapter` interface (current route, route tree, navigate, history events)                                                                                               | P0  |
| C-3  | `StorageAdapter` interface (async list keys, read, write, delete, optional watch) with any number of named stores                                                                 | P0  |
| C-4  | `HostCollector` interface for data collected on the developer's machine (native logs, perf)                                                                                       | P0  |
| C-5  | Protocol v2: generic state sources, named storage stores and collector streams replace Redux/MMKV-specific shapes                                                                 | P0  |
| C-6  | First-party adapters: Redux (with optional saga), Zustand, React Navigation, Expo Router, MMKV, AsyncStorage, expo-secure-store                                                   | P0  |
| C-7  | Native log collector: Android `adb logcat`, iOS simulator `simctl log stream`                                                                                                     | P0  |
| C-8  | Expo support: works in dev client builds. Expo Go works for JS-only adapters. Documented host detection for tunnel/LAN                                                            | P0  |
| C-9  | No required peer dependencies other than `react-native`. Adapters import their libraries lazily or ship as subpath exports                                                        | P0  |
| C-10 | Configurable diff volatility patterns (RTK Query patterns become a preset)                                                                                                        | P1  |
| C-11 | Additional adapters: TanStack Query, Jotai, MobX, Wix react-native-navigation, expo-sqlite, iOS physical device logs                                                              | P2  |
| C-12 | Interactive controls in the UI: navigate to a route, edit a state value, dispatch an action, add, edit or delete a storage key. Each write is confirmed and shown in the timeline | P0  |
| C-13 | Driver protocol: one command set (navigate, open_url, dispatch, set_state, storage_write, storage_delete) used by both the UI (C-12) and MCP (V-1)                                | P0  |

### 6.4 Verify loop (Phase 3)

| ID  | Requirement                                                                                                                         | P   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | --- |
| V-1 | MCP access to the driver (C-13): the agent can navigate, open deep links, dispatch and write state or storage                       | P0  |
| V-2 | Scenario API: `devlens.scenario(name, fn)` registers named flows that an agent can list and run                                     | P0  |
| V-3 | Baselines cover state, storage, navigation, network summary and analytics events, with volatility filtering                         | P0  |
| V-4 | MCP tools: `list_scenarios`, `run_scenario`, `save_baseline`, `verify_against_baseline` returning a structured pass/fail with diffs | P0  |
| V-5 | Assertions: an agent can assert on paths, events and requests (e.g. "event `checkout_started` fired with `cartSize > 0`")           | P0  |
| V-6 | Manual fallback: the agent asks the developer to perform a flow, then captures and diffs                                            | P0  |
| V-7 | Perf regression: FPS/CPU/RAM deltas against the baseline, from Flashlight on Android and `xctrace` on iOS                           | P1  |
| V-8 | Human-readable HTML report for each verification run                                                                                | P1  |

### 6.5 Extras (Phase 4)

| ID  | Requirement                                                                                                                | P   |
| --- | -------------------------------------------------------------------------------------------------------------------------- | --- |
| X-1 | Analytics QA: validate captured events against a tracking plan file (event names, required props, per-screen expectations) | P1  |
| X-2 | Causal timeline: correlate action → request → navigation → state change and answer "why did X change?"                     | P2  |
| X-3 | Allowlist-based redaction and per-tool MCP scopes                                                                          | P1  |
| X-4 | Additional adapters and collectors from C-11                                                                               | P2  |

## 7. User experience principles

- **Zero config by default.** `connectDevTools()` with no arguments must connect and capture console and network. Each adapter is one line.
- **One place.** Every data type is reachable from the same window and the same MCP server. RN DevTools included.
- **Act, don't just look.** Anything the UI shows can be changed from the UI where the library allows it.
- **Prove it's cheap.** The tool shows its own cost.
- **Data stays local.** Nothing leaves the developer's machine unless an AI client the developer configured asks for it.

## 8. Technical constraints

- Monorepo layout (`bridge`, `shared`, `mcp`, `server`, `dashboard`) stays. An `electron` package is added in Phase 1.
- The bridge supports RN ≥ 0.76, Hermes, and the New Architecture (bridgeless).
- The bridge is a no-op when `__DEV__` is false.
- The code style rules in `.claude/CLAUDE.md` apply: about 200 lines per file at most, types in `types.ts`, no logic in components, co-located tests.
- Every task has an approved design doc before any code is written (see [design/README.md](../design/README.md)).

## 9. Success metrics

| Metric                                      | Target (6 months after v1.0)                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| GitHub stars                                | 500                                                                              |
| Weekly npm downloads of `rn-devlens-bridge` | 1,000                                                                            |
| Time from install to first captured event   | under 5 minutes, measured in a fresh Expo app                                    |
| Verify loop demo                            | One public video where an agent fixes a bug and verifies it with no human clicks |
| Stack coverage                              | Every P0 adapter has an example app in CI                                        |
| Bridge overhead                             | Within the PF-1 budget on every release, with numbers published in the README    |

## 10. Risks

| Risk                                              | Mitigation                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Wide adapter surface becomes a maintenance burden | Small adapter interfaces, contract tests shared by all adapters, community adapters through a documented API |
| Expo Go cannot load native code                   | JS-only adapters work in Expo Go. Native features require a dev client, and this is documented               |
| Electron app size and signing cost                | Ship the CLI first. Electron wraps the same server                                                           |
| Competitors add diff/verify                       | Ship the verify loop early in public and build on analytics QA, which no competitor covers                   |
| Sensitive data reaches AI providers               | Redaction by default (F-3), allowlists (X-3), a clear statement in the docs of what is sent                  |

## 11. Decisions log

| Date       | Decision                                                                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-09 | Product renamed to **Witness**. npm packages: `rn-witness` (app side), `rn-witness-server` (CLI `witness`), `rn-witness-mcp`. `rn-witness-shared` stays private and bundled |
| 2026-12-09 | License: MIT                                                                                                                                                                |
| 2026-12-09 | iOS perf via `xctrace` (simulator and device) in V-7                                                                                                                        |
| 2026-12-09 | Minimum React Native version: 0.76                                                                                                                                          |
| 2026-12-09 | Expo Go: JS-only adapters supported, native adapters need a dev client                                                                                                      |
| 2026-12-09 | Desktop v1.0 ships on macOS, Windows and Linux. macOS is signed and notarized (Apple Developer account available). Windows is unsigned in v1.0                              |
| 2026-12-09 | Security: localhost auto-approve, LAN devices need one-click approval, dashboard is localhost-only with a session token                                                     |
| 2026-12-09 | Verify loop driver: in-app driver (navigate, deep link, dispatch, scenarios) plus a manual fallback. No external UI driver in v1                                            |
| 2026-12-09 | AI clients: MCP over stdio and Streamable HTTP, with config presets for all common clients                                                                                  |

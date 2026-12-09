# Witness: Product Requirements Document

|              |                                      |
| ------------ | ------------------------------------ |
| Status       | Draft v2 (reviewed for completeness) |
| Owner        | Yair Pinchasi                        |
| Last updated | 2026-12-09                           |
| Roadmap      | [ROADMAP.md](ROADMAP.md)             |

## 1. Summary

Witness (formerly RN DevLens) is a desktop debugging app for React Native and Expo. It captures what happens inside a running app (state, network, navigation, storage, console, analytics events, native logs and performance) and shows it in one window, together with the embedded React Native DevTools. It gives AI coding assistants the same view, and the same controls, through MCP.

The headline feature is the **verify loop**: an AI assistant changes code, drives the app through a flow from inside the app, captures the result, diffs it against a saved baseline, and reports pass or fail. The assistant checks its own fix instead of asking the developer to check it.

## 2. Problem

1. **Fixes from AI assistants go unverified.** Assistants can edit RN code but cannot tell whether the change worked at runtime. The developer has to rebuild, click through the flow and eyeball the result. Current MCP integrations for RN (Reactotron, Rozenite for Agents, Radon AI, Buoy, Expo MCP) expose read-only "what is happening now" data. None of them compare a baseline with the current state, so none can answer "did my change break anything?"
2. **Debugging tools are split up.** Since Flipper was deprecated, RN developers combine RN DevTools for network and profiling, Reactotron for Redux, a separate storage viewer and `adb logcat` in a terminal. In the State of React Native 2024 survey, 70% of developers relied mostly on `console.log` and 54% asked for better debugging.
3. **Existing tools assume one stack.** Most tools support Redux and MMKV/AsyncStorage well and everything else poorly or not at all. Expo Router, Zustand and Jotai users get partial coverage.
4. **Setup is high friction.** Each tool needs its own install, config and wiring code.
5. **The tools slow the app down.** Debug tools serialize large state trees, deep-clone navigation state and duplicate network capture on the JS thread. Developers cannot tell whether a slowdown comes from their app or from the tool, and test with the tool off to be sure. _(First-hand experience of the product owner as an RN developer.)_
6. **The UIs are read-only and hard to read.** Developers can look at state, storage and navigation but cannot act on them: no jumping to a screen, no editing a value, no adding or removing a storage key. Layouts are dense and hard to scan.
7. **RN DevTools lives in a separate window.** Breakpoints, the component tree and the profiler are in RN DevTools, and everything else is in other tools.

## 3. Target users

| Persona                                              | Need                                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **RN/Expo app developer** (primary)                  | One tool that sees everything in their app, whatever libraries they use, set up in minutes                         |
| **Developer working with an AI assistant** (primary) | Their assistant (Claude Code, Cursor, Copilot, Codex, Gemini CLI…) can see runtime data and verify its own changes |
| **QA / analytics owner** (secondary)                 | Confirm analytics events fire with the right props on each screen                                                  |
| **Open-source contributor** (secondary)              | Can build, test and add an adapter without asking the maintainer                                                   |

## 4. Goals and non-goals

### Goals

- **G1. Stack-agnostic.** Works with any state manager, navigation library and storage through adapters, on bare RN and Expo (dev client builds fully; Expo Go for JS-only adapters).
- **G2. One install.** A desktop app bundles the server, dashboard and MCP server. The app side is one npm package with zero-config defaults.
- **G3. AI verify loop.** Any MCP-capable assistant can capture a baseline, drive a scenario in the app, diff the result and get a structured pass/fail report.
- **G4. Assistant-neutral.** Standard MCP over stdio and Streamable HTTP, with one-click config for common clients.
- **G5. Never harm the app.** The bridge never crashes the host app, and it is fully removed from production builds.
- **G6. Secure and private by default.** Runtime data stays on the developer's machine and approved devices. It goes to an AI provider only when an AI client the developer configured asks for it, and sensitive values are redacted first.
- **G7. Measurably low overhead.** The bridge has a published overhead budget, enforced in CI, and the app shows its own measured overhead.
- **G8. Interactive, not read-only.** From the UI the developer can navigate to a screen, edit state, dispatch actions and change storage. The AI uses the same controls through MCP, behind an explicit permission.
- **G9. Everything in one window.** React Native DevTools (breakpoints, components, profiler, memory) is embedded in the desktop app.
- **G10. Ready for open source.** A stranger can install it, read how it works, report a bug and contribute without help.

### Non-goals

- Production monitoring or crash reporting (Sentry, Expo Observe cover this).
- A UI test framework with real taps and gestures. External drivers may plug in later as an optional collector.
- Re-implementing React Native DevTools features (debugger, component tree, profiler, memory). They are embedded as-is (G9, D-8).
- Cloud sync, team accounts or usage telemetry.
- Web or non-RN targets.

## 5. Competitive position

| Tool                | Runtime data to AI                                                                                         | Diff / verify | Stack coverage         | Cost              |
| ------------------- | ---------------------------------------------------------------------------------------------------------- | ------------- | ---------------------- | ----------------- |
| Reactotron + MCP    | State, network, AsyncStorage                                                                               | No            | Redux / MST focused    | Free              |
| Rozenite for Agents | Per-plugin, CLI-based                                                                                      | No            | Plugin ecosystem       | Free              |
| Radon AI            | Logs, network, screenshot, component tree                                                                  | No            | Any (no state/storage) | Paid              |
| Buoy                | Broad, with event timeline                                                                                 | No            | Broad                  | MCP is paid       |
| Expo MCP            | Logs, screenshot, router sitemap, taps                                                                     | No            | Expo SDK 54+           | Free              |
| **Witness**         | State, network, navigation, storage, console, analytics, native logs, perf; app control through the driver | **Yes**       | Adapters for any stack | Free, open source |

Witness does not offer screenshots, taps or the component tree over MCP in v1. Developers who need them can run Expo MCP or Radon next to it.

**Positioning:** "Your AI assistant can see your React Native app and check its own fixes."

## 6. Product requirements

Requirement IDs are referenced by roadmap tasks. Priority: **P0** must ship for v1.0, **P1** should ship, **P2** later.

### 6.1 Foundation, security and release (Phase 0)

| ID   | Requirement                                                                                                                                                                             | P   |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| F-1  | The HTTP server, REST API and dashboard WebSocket accept only loopback connections, with an Origin check, a Host header check (DNS rebinding) and a session token                       | P0  |
| F-2  | Bridge connections from loopback are auto-approved. LAN connections need one-click approval, and approved devices are remembered. Only the `/bridge` endpoint is reachable from the LAN | P0  |
| F-3  | Sensitive headers (`Authorization`, `Cookie`, `Set-Cookie`) are redacted by default, and a setting turns this off                                                                       | P0  |
| F-4  | The bridge cannot throw into or alter app behaviour, including fetch results and saga execution                                                                                         | P0  |
| F-5  | Each network request is recorded exactly once                                                                                                                                           | P0  |
| F-6  | All payloads (full state, snapshots, nav state) are size-bounded                                                                                                                        | P0  |
| F-7  | `npm i -g rn-witness-server` works with no private packages                                                                                                                             | P0  |
| F-8  | Server port is configurable (`--port`, `WITNESS_PORT`). The dashboard gets the server URL and token from injected config, never from `window.location`                                  | P0  |
| F-9  | Bridge and server exchange a hello message with protocol version and device identity (id, name, platform, app id). A version mismatch shows a clear warning                             | P0  |
| F-10 | The MCP server works whether it starts before or after the Witness server, and reconnects indefinitely                                                                                  | P0  |
| F-11 | MCP clients get the session token from a local file readable only by the user (`~/.witness/session.json`, mode 0600)                                                                    | P0  |
| F-12 | Snapshots and baselines saved to disk never contain encrypted-storage values in plain text (masked by default), and files are readable only by the user                                 | P0  |
| F-13 | MCP `query_state` reads the live app, not a stale mirror, in both local and remote mode                                                                                                 | P0  |
| F-14 | CLI supports `--version` and `--help`, and every package reports its real version (MCP server info included)                                                                            | P0  |
| F-15 | Product renamed to Witness: packages, CLI binary `witness`, env vars `WITNESS_*`, data dir `~/.witness` with automatic migration from `~/.rn-devlens`                                   | P0  |
| F-16 | MIT license in the repo and every package                                                                                                                                               | P0  |
| F-17 | Minimum React Native version 0.76                                                                                                                                                       | P0  |
| F-18 | CI on GitHub Actions runs lint, type check and tests on every PR                                                                                                                        | P0  |
| F-19 | Release pipeline: changesets, semantic versioning, generated changelog, npm publish from CI with provenance                                                                             | P0  |
| F-20 | Open-source repo files: README with quick start, CONTRIBUTING, SECURITY policy, code of conduct, issue and PR templates                                                                 | P0  |
| F-21 | Privacy statement: what data is captured, where it goes, what an AI client receives. No telemetry. The update check can be turned off                                                   | P0  |
| F-22 | The bridge is fully removed from production bundles, verified by a bundle test                                                                                                          | P0  |
| F-23 | Docs match the code (tool names, tabs, paths, package names), dead code is removed, and oversized files touched by Phase 0 are split                                                    | P1  |

### 6.2 Performance (Phases 0, 1 and 2)

| ID   | Requirement                                                                                                                                                                        | P   |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| PF-1 | Overhead budget: median added cost per state change under 1 ms; network capture under 0.5 ms per request; in the example app, under 2% of JS thread time                           | P0  |
| PF-2 | Benchmark harness in CI that measures PF-1 on every PR (Node microbenchmark from Phase 0, on-device run once example apps exist) and fails when the budget is exceeded             | P0  |
| PF-3 | The bridge reports its own overhead (time spent in Witness code, bytes sent) and the UI shows it                                                                                   | P0  |
| PF-4 | No periodic full-state sync. The bridge sends diffs; the server applies them to keep current state; full state is sent only on request, on reconnect, or when a diff was truncated | P0  |
| PF-5 | Streams are subscription-based: the bridge sends a data type only while a screen or MCP tool needs it                                                                              | P1  |
| PF-6 | Pause and resume capture from the UI. The bridge stops capturing (not only stops sending) while paused                                                                             | P1  |
| PF-7 | Heavy work (serialization, diffing) is deferred off the interaction path (batched, idle-time)                                                                                      | P1  |

### 6.3 Desktop app and UI (Phase 1)

| ID   | Requirement                                                                                                                                                                                        | P   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| D-1  | Desktop app for macOS, Windows and Linux that bundles server, dashboard and MCP                                                                                                                    | P0  |
| D-2  | Redesigned dashboard built around the generic data model (named state sources, named storage stores). The shell has places for collectors and the verify panel, which are filled in Phases 2 and 3 | P0  |
| D-3  | "Connect AI assistant" screen that writes MCP config for Claude Code, Claude Desktop, Cursor, Windsurf, VS Code (Copilot), Codex, Gemini CLI and Zed, plus a copyable Streamable HTTP URL          | P0  |
| D-4  | Device list with approval prompts (F-2), and a device switcher                                                                                                                                     | P0  |
| D-5  | Onboarding screen that detects no connected app and shows the setup snippet for the project type                                                                                                   | P1  |
| D-6  | Signed, notarized macOS build with auto-update. Windows ships unsigned with SmartScreen instructions                                                                                               | P0  |
| D-7  | Dark and light themes                                                                                                                                                                              | P2  |
| D-8  | Embedded React Native DevTools: debug targets discovered through Metro, the official frontend shown as a screen                                                                                    | P0  |
| D-9  | UI clarity standard: every screen passes a usability checklist (clear hierarchy, readable at a glance, empty and error states, keyboard navigation) and has component tests                        | P0  |
| D-10 | Multiple devices at once: the server keeps a separate session per device, and the dashboard and MCP tools pick a device                                                                            | P0  |
| D-11 | Streamable HTTP MCP requires the session token and an Origin check                                                                                                                                 | P0  |
| D-12 | The desktop app installs a `witness` command so stdio MCP clients can launch the MCP server                                                                                                        | P0  |

### 6.4 Stack-agnostic core (Phase 2)

| ID   | Requirement                                                                                                                                                                                                      | P   |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| C-1  | `StateAdapter` interface: subscribe, getState, optional event names, write (dispatch or set at path where the library supports it)                                                                               | P0  |
| C-2  | `NavigationAdapter` interface: current route, route tree, navigate, history events                                                                                                                               | P0  |
| C-3  | `StorageAdapter` interface: async list keys, read, write, delete, optional watch; any number of named stores                                                                                                     | P0  |
| C-4  | `HostCollector` interface for data collected on the developer's machine (native logs, perf)                                                                                                                      | P0  |
| C-5  | Protocol v2: generic state sources, named storage stores and collector streams replace Redux/MMKV-specific shapes. It implements the dashboard view model from Phase 1                                           | P0  |
| C-6  | First-party adapters: Redux (with optional saga), Zustand, React Navigation, Expo Router, MMKV, AsyncStorage, expo-secure-store                                                                                  | P0  |
| C-7  | Native log collector: Android `adb logcat`, iOS simulator `simctl log stream`                                                                                                                                    | P0  |
| C-8  | Expo support: works in dev client builds; Expo Go works for JS-only adapters; host detection for LAN and tunnel is documented; a fresh Expo app reaches its first captured event in under 5 minutes              | P0  |
| C-9  | No required peer dependencies other than `react-native`. Adapters ship as subpath exports                                                                                                                        | P0  |
| C-10 | Configurable diff volatility patterns (RTK Query patterns become a preset)                                                                                                                                       | P1  |
| C-11 | Additional adapters: TanStack Query, Jotai, MobX, Wix react-native-navigation, expo-sqlite, iOS physical device logs                                                                                             | P2  |
| C-12 | Interactive controls in the UI: navigate to a route, edit a state value, dispatch an action, add, edit or delete a storage key. Each write is confirmed and appears in the activity log of the screen it changed | P0  |
| C-13 | Driver protocol: one command set (navigate, open_url, dispatch, set_state, storage_write, storage_delete) used by the UI (C-12) and MCP (V-1)                                                                    | P0  |
| C-14 | Saga effects are shown in the State screen and available through an MCP tool                                                                                                                                     | P1  |
| C-15 | Host detection uses only public React Native APIs                                                                                                                                                                | P0  |
| C-16 | Network capture covers `expo/fetch`                                                                                                                                                                              | P1  |

### 6.5 Verify loop (Phase 3)

| ID   | Requirement                                                                                                                          | P   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------ | --- |
| V-1  | MCP access to the driver (C-13): navigate, open deep links, dispatch, write state or storage                                         | P0  |
| V-2  | Scenario API: `witness.scenario(name, fn)` registers named flows that an agent can list and run                                      | P0  |
| V-3  | Baselines cover state, storage, navigation, network summary and analytics events, with volatility filtering                          | P0  |
| V-4  | MCP tools: `list_scenarios`, `run_scenario`, `save_baseline`, `verify_against_baseline`, returning a structured pass/fail with diffs | P0  |
| V-5  | Assertions: an agent can assert on paths, events and requests (for example "event `checkout_started` fired with `cartSize > 0`")     | P0  |
| V-6  | Manual fallback: the agent asks the developer to perform a flow, then captures and diffs                                             | P0  |
| V-7  | Perf regression: FPS/CPU/RAM deltas against the baseline, from Flashlight on Android and `xctrace` on iOS                            | P1  |
| V-8  | Human-readable HTML report for each verification run                                                                                 | P1  |
| V-9  | MCP write tools (V-1, `run_scenario`) are off until the developer turns them on in settings, per device                              | P0  |
| V-10 | A public end-to-end demo: an agent fixes a seeded bug in an example app and verifies the fix with no human clicks                    | P0  |

### 6.6 Extras (Phase 4)

| ID  | Requirement                                                                                                                | P   |
| --- | -------------------------------------------------------------------------------------------------------------------------- | --- |
| X-1 | Analytics QA: validate captured events against a tracking plan file (event names, required props, per-screen expectations) | P1  |
| X-2 | Causal timeline: correlate action → request → navigation → state change and answer "why did X change?"                     | P2  |
| X-3 | Allowlist-based redaction and per-tool MCP scopes                                                                          | P1  |
| X-4 | Additional adapters and collectors from C-11                                                                               | P2  |
| X-5 | Documentation site                                                                                                         | P2  |

## 7. User experience principles

- **Zero config by default.** `connectDevTools()` with no arguments connects and captures console and network. Each adapter is one line.
- **One place.** Every data type is reachable from the same window and the same MCP server, RN DevTools included.
- **Act, don't just look.** Anything the UI shows can be changed from the UI where the library allows it.
- **Prove it's cheap.** The tool shows its own cost.
- **Data stays local.** See G6 and F-21.

## 8. Technical constraints

- Monorepo layout (`bridge`, `shared`, `mcp`, `server`, `dashboard`) stays. An `electron` package is added in Phase 1. `shared` stays private and is bundled into the packages that use it.
- The bridge supports RN ≥ 0.76, Hermes, and the New Architecture (bridgeless).
- The code style rules in `.claude/CLAUDE.md` apply: about 200 lines per file at most, types in `types.ts`, no logic in components, co-located tests. A file that already breaks the limit is split before a task adds to it.
- The SOLID rules in `.claude/CLAUDE.md` are carried out by roadmap tasks: StateStore split (P0-31), Zustand slices (P1-05), bridge plugin registry (P2-04).
- Every task has an approved design doc before any code is written (see [design/README.md](../design/README.md)).

## 9. Success metrics

| Metric                                    | Target (6 months after v1.0)                                                     | Produced by                    |
| ----------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------ |
| GitHub stars                              | 500                                                                              | Launch (P3-18)                 |
| Weekly npm downloads of `rn-witness`      | 1,000                                                                            | Releases (P0-41)               |
| Time from install to first captured event | under 5 minutes in a fresh Expo app                                              | Timed onboarding check (P2-29) |
| Verify loop demo                          | One public video where an agent fixes a bug and verifies it with no human clicks | P3-14                          |
| Stack coverage                            | Every P0 adapter has an example app in CI                                        | P2-24, P2-25                   |
| Bridge overhead                           | Within the PF-1 budget on every release, numbers published in the README         | P0-35, P2-27                   |

## 10. Risks

| Risk                                              | Mitigation                                                                                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Wide adapter surface becomes a maintenance burden | Small adapter interfaces, contract tests shared by all adapters, community adapters through a documented API                              |
| Expo Go cannot load native code                   | JS-only adapters work in Expo Go. Native features require a dev client, and this is documented                                            |
| Electron app size and signing cost                | The CLI ships first. The desktop app wraps the same server                                                                                |
| Competitors add diff/verify                       | Ship the verify loop early in public and build on analytics QA, which no competitor covers                                                |
| Sensitive data reaches AI providers               | Redaction by default (F-3), masked encrypted storage (F-12), write tools off by default (V-9), allowlists (X-3), privacy statement (F-21) |
| An AI agent changes app data by mistake           | Write tools off by default (V-9), every write confirmed and logged (C-12)                                                                 |
| Phase 0 is long and invisible                     | Each task is small, the plan document shows progress, first public release at the end of Phase 0                                          |

## 11. Decisions log

| Date       | Decision                                                                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-09 | Product renamed to **Witness**. npm packages: `rn-witness` (app side), `rn-witness-server` (CLI `witness`), `rn-witness-mcp`. `rn-witness-shared` stays private and bundled |
| 2026-12-09 | License: MIT                                                                                                                                                                |
| 2026-12-09 | Headline feature: AI verify loop                                                                                                                                            |
| 2026-12-09 | Verify driver: in-app driver (navigate, deep link, dispatch, scenarios) plus a manual fallback. No external UI driver in v1                                                 |
| 2026-12-09 | Phase order: 0 Foundation, 1 Desktop app and UI, 2 Stack-agnostic core, 3 Verify loop, 4 Extras. The UI is designed against the future generic data model                   |
| 2026-12-09 | Security: loopback auto-approve, LAN devices need one-click approval, dashboard and API loopback-only with a session token                                                  |
| 2026-12-09 | AI clients: MCP over stdio and Streamable HTTP, with config presets for all common clients                                                                                  |
| 2026-12-09 | React Native DevTools is embedded, not rebuilt                                                                                                                              |
| 2026-12-09 | Performance budget enforced in CI. The tool shows its own overhead                                                                                                          |
| 2026-12-09 | Minimum React Native version: 0.76                                                                                                                                          |
| 2026-12-09 | Expo Go: JS-only adapters supported, native adapters need a dev client                                                                                                      |
| 2026-12-09 | iOS perf via `xctrace` (simulator and device) in V-7                                                                                                                        |
| 2026-12-09 | Desktop v1.0 ships on macOS, Windows and Linux. macOS is signed and notarized. Windows is unsigned in v1.0                                                                  |
| 2026-12-09 | Workflow: a design doc per task, written just before the task and approved by the owner. No code before that                                                                |
| 2026-12-09 | No public migration for old DevLens users beyond the data dir: the old packages were only on an internal registry                                                           |
| 2026-12-09 | _Proposed, waiting for the owner:_ no telemetry; the npm update check stays, with an off switch                                                                             |

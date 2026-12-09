# Witness: Roadmap

Requirements are defined in [PRD.md](PRD.md). Each task:

- is one pull request, about one day of work or less;
- maps to at least one PRD requirement;
- gets a design doc in `docs/design/<task-id>.md`, written and approved **just before** the task starts (see [design/README.md](../design/README.md)). No code is written before that.

Status: `todo` · `design` (doc in review) · `ready` (doc approved) · `doing` · `done`.

Phases 0 and 1 are broken down in full. Tasks in phases 2–4 are provisional: they are re-checked at the start of each phase, with what earlier phases taught us.

**Order:** 0 Foundation → 1 Desktop app and UI → 2 Stack-agnostic core → 3 Verify loop → 4 Extras.

---

## Phase 0: Foundation

Goal: the existing tool is secure, correct and installable by a stranger. No new features.
Exit criteria: all F-\* P0 requirements met, `npm i -g rn-devlens` works on a clean machine, all tests green.

| ID    | Task                                                                                                                                                                                                                             | Req        | Depends on          | Status |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------- | ------ |
| P0-01 | Reject unknown WebSocket paths. Only `/bridge` and `/dashboard` are accepted                                                                                                                                                     | F-1        | –                   | design |
| P0-02 | Dashboard WebSocket: accept localhost only, plus an Origin check                                                                                                                                                                 | F-1        | P0-01               | todo   |
| P0-03 | Dashboard session token: the server generates it, the dashboard sends it on connect, and the server rejects connections without it                                                                                               | F-1        | P0-02               | todo   |
| P0-04 | Bridge connection classification: localhost is auto-approved, LAN goes into a "pending approval" state (server side only)                                                                                                        | F-2        | P0-01               | todo   |
| P0-05 | Device approval protocol messages, and persistence of trusted devices in `~/.rn-devlens/trusted-devices.json`                                                                                                                    | F-2        | P0-04               | todo   |
| P0-06 | Minimal approval prompt in the current dashboard (replaced in Phase 1)                                                                                                                                                           | F-2        | P0-05               | todo   |
| P0-07 | Redact sensitive headers in the bridge network plugin, with a config flag to disable                                                                                                                                             | F-3        | –                   | todo   |
| P0-08 | Fetch wrapper: DevLens errors never fail or change a successful request                                                                                                                                                          | F-4        | –                   | todo   |
| P0-09 | Saga monitor: wrap every callback in try/catch                                                                                                                                                                                   | F-4        | –                   | todo   |
| P0-10 | Redux plugin: never send a function as the action type (thunk leak)                                                                                                                                                              | F-4        | –                   | todo   |
| P0-11 | Deduplicate fetch/XHR network capture so each request is recorded once                                                                                                                                                           | F-5        | P0-08               | todo   |
| P0-12 | Bound the full state, snapshot and nav state payloads with the existing truncation utilities                                                                                                                                     | F-6        | –                   | todo   |
| P0-13 | Bundle `shared` into `mcp` and `server` with tsup, and remove the runtime dependency on the private package                                                                                                                      | F-7        | –                   | todo   |
| P0-14 | Clean-machine install check: pack, install into a temp prefix and run `rn-devlens --version` in CI                                                                                                                               | F-7        | P0-13               | todo   |
| P0-15 | Configurable port: `--port` and `DEVLENS_PORT` in the server, matching config in bridge and MCP                                                                                                                                  | F-8        | –                   | todo   |
| P0-16 | Dashboard gets the server URL from injected config, not `window.location`                                                                                                                                                        | F-8        | P0-15               | todo   |
| P0-17 | Protocol version handshake (`protocolVersion` in the hello messages) with a mismatch warning                                                                                                                                     | F-9        | –                   | todo   |
| P0-18 | MCP server reports the real package version                                                                                                                                                                                      | F-9        | P0-13               | todo   |
| P0-19 | MCP remote client reconnects indefinitely with backoff                                                                                                                                                                           | F-10       | –                   | todo   |
| P0-20 | Rename the `get_metro_*` tools to `get_console_logs`, `get_console_errors`, `get_status`. Delete the dead `MetroReader` and `reporter.cjs`                                                                                       | –          | –                   | todo   |
| P0-21 | Doc drift: update CLAUDE.md, ARCHITECTURE.md and the READMEs (tool count, tabs, paths, file locations)                                                                                                                           | –          | P0-20               | todo   |
| P0-22 | Rename to Witness: package names (`rn-witness`, `rn-witness-server`, `rn-witness-mcp`, private `rn-witness-shared`), CLI binary `witness`, data dir `~/.witness`, docs. GitHub repo rename is done by the owner                  | –          | P0-13, P0-21        | todo   |
| P0-23 | Add MIT `LICENSE` and `license` fields in every package.json                                                                                                                                                                     | –          | –                   | todo   |
| P0-24 | Raise the minimum React Native version to 0.76 (peer dep, docs)                                                                                                                                                                  | –          | –                   | todo   |
| P0-25 | Bridge benchmark harness: a reproducible workload (store with large state, 1k dispatches, 200 requests, nav changes) that reports median and p95 overhead. First run records the current numbers. CI gate added once P0-27 lands | PF-2       | –                   | todo   |
| P0-26 | Bridge self-metrics: time spent in Witness code and bytes sent, reported in a periodic `bridge_stats` message                                                                                                                    | PF-3       | P0-17               | todo   |
| P0-27 | Remove the periodic full-state sync. Send diffs only, and full state on request or reconnect                                                                                                                                     | PF-4       | P0-25               | todo   |
| P0-28 | Navigation plugin: send nav state only when it changes, without deep cloning                                                                                                                                                     | PF-4, F-6  | P0-25               | todo   |
| P0-29 | Turn on the CI overhead gate (PF-1 budget) using the harness from P0-25                                                                                                                                                          | PF-1, PF-2 | P0-27, P0-28, P0-11 | todo   |

## Phase 1: Desktop app and UI

Goal: one installable desktop app with a dashboard that looks professional and is built around the generic data model. Until Phase 2, today's data is mapped into the new model by an adapter layer in the dashboard.
Exit criteria: D-1 to D-4 met, a signed macOS build plus Windows and Linux builds launch the server, and an existing app connects to it.

| ID    | Task                                                                                                                                                             | Req  | Depends on   | Status |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------ | ------ |
| P1-01 | Visual direction: two or three mockup directions in the visual companion, then pick one and write a design tokens doc (colour, type, spacing)                    | D-2  | –            | todo   |
| P1-02 | Information architecture: navigation structure, screen list, and where devices, sources, stores, collectors and verify live                                      | D-2  | P1-01        | todo   |
| P1-03 | Dashboard view model: generic types (StateSource, StorageStore, CollectorStream) plus a mapper from today's protocol                                             | D-2  | P1-02        | todo   |
| P1-04 | Design system foundation: theme tokens in MUI, base layout shell, sidebar, top bar                                                                               | D-2  | P1-01        | todo   |
| P1-05 | Shared components restyled: JsonTree, FlatDiffView, SearchField, EmptyState, ResizablePanel                                                                      | D-2  | P1-04        | todo   |
| P1-06 | State screen on the new shell and view model                                                                                                                     | D-2  | P1-03, P1-05 | todo   |
| P1-07 | Network screen on the new shell                                                                                                                                  | D-2  | P1-05        | todo   |
| P1-08 | Navigation screen on the new shell                                                                                                                               | D-2  | P1-05        | todo   |
| P1-09 | Storage screen with named stores                                                                                                                                 | D-2  | P1-03, P1-05 | todo   |
| P1-10 | Console screen on the new shell                                                                                                                                  | D-2  | P1-05        | todo   |
| P1-11 | Analytics screen on the new shell                                                                                                                                | D-2  | P1-05        | todo   |
| P1-12 | Devices screen: connected devices, approval prompts, per-device session switch                                                                                   | D-4  | P0-06, P1-04 | todo   |
| P1-13 | Electron package scaffold: main process starts the server in-process, the window loads the dashboard                                                             | D-1  | P0-16        | todo   |
| P1-14 | Electron: inject the server URL and session token into the dashboard                                                                                             | D-1  | P1-13, P0-03 | todo   |
| P1-15 | MCP over Streamable HTTP, served by the same server                                                                                                              | D-3  | P0-13        | todo   |
| P1-16 | "Connect AI assistant" screen: client list and config writers for Claude Code, Claude Desktop, Cursor, Windsurf, VS Code, Codex, Gemini CLI, Zed                 | D-3  | P1-04, P1-15 | todo   |
| P1-17 | Onboarding empty state: detect no app connected, show the setup snippet                                                                                          | D-5  | P1-04        | todo   |
| P1-18 | macOS packaging: electron-builder, signing and notarization, auto-update channel                                                                                 | D-6  | P1-13        | todo   |
| P1-19 | Windows (unsigned, with SmartScreen instructions) and Linux (AppImage, deb) builds in CI                                                                         | D-1  | P1-18        | todo   |
| P1-20 | Embedded React Native DevTools: discover targets through Metro (`/json/list`), show the official frontend as a screen, handle no-Metro and multiple-target cases | D-8  | P1-13        | todo   |
| P1-21 | Overhead indicator: show `bridge_stats` (ms per action, bytes/s) in the top bar with a detail popover                                                            | PF-3 | P0-26, P1-04 | todo   |
| P1-22 | Pause and resume capture from the UI                                                                                                                             | PF-6 | P1-04        | todo   |
| P1-23 | Usability review of every screen against the D-9 checklist, and fixes                                                                                            | D-9  | P1-06…P1-12  | todo   |

## Phase 2: Stack-agnostic core (provisional)

Goal: works with any state, navigation and storage library, on bare RN and Expo. Native logs collected from the host.

| ID    | Task                                                                                                                                                                   | Req           | Depends on   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------ |
| P2-01 | Adapter interfaces in `bridge`: StateAdapter, NavigationAdapter, StorageAdapter, plus shared contract test suites                                                      | C-1, C-2, C-3 | –            |
| P2-02 | Protocol v2 types in `shared`, with a v1 compatibility shim in the server                                                                                              | C-5           | P2-01        |
| P2-03 | Bridge core refactor: `connectDevTools({ state, navigation, storage })` takes adapter arrays. Existing plugins move behind the interfaces                              | C-1…C-3       | P2-01        |
| P2-04 | Redux adapter (enhancer-based), with saga as an optional sub-adapter                                                                                                   | C-6           | P2-03        |
| P2-05 | Zustand adapter                                                                                                                                                        | C-6           | P2-03        |
| P2-06 | React Navigation adapter                                                                                                                                               | C-6           | P2-03        |
| P2-07 | Expo Router adapter                                                                                                                                                    | C-6, C-8      | P2-06        |
| P2-08 | MMKV storage adapter                                                                                                                                                   | C-6           | P2-03        |
| P2-09 | AsyncStorage adapter                                                                                                                                                   | C-6           | P2-03        |
| P2-10 | expo-secure-store adapter                                                                                                                                              | C-6           | P2-03        |
| P2-11 | Drop the required peer deps. Subpath exports per adapter (`rn-devlens-bridge/redux` …)                                                                                 | C-9           | P2-04…P2-10  |
| P2-12 | Server and MCP consume protocol v2 (snapshots, diff, query)                                                                                                            | C-5           | P2-02        |
| P2-13 | Dashboard view-model mapper switches from v1 to v2                                                                                                                     | C-5           | P2-12, P1-03 |
| P2-14 | HostCollector interface in the server, plus collector stream messages to dashboard and MCP                                                                             | C-4           | P2-02        |
| P2-15 | Android native logs collector (`adb logcat`, filtered by app pid)                                                                                                      | C-7           | P2-14        |
| P2-16 | iOS simulator native logs collector (`simctl spawn log stream`)                                                                                                        | C-7           | P2-14        |
| P2-17 | Native logs screen and MCP tool `get_native_logs`                                                                                                                      | C-7           | P2-15, P2-16 |
| P2-18 | Expo host detection: dev client, LAN and tunnel, with documented fallbacks                                                                                             | C-8           | P2-03        |
| P2-19 | Configurable diff volatility patterns, with an RTK Query preset                                                                                                        | C-10          | P2-12        |
| P2-20 | Example apps in CI: bare RN + Redux + React Navigation + MMKV; Expo + Zustand + Expo Router + AsyncStorage                                                             | C-6, C-8      | P2-04…P2-10  |
| P2-21 | Driver protocol in the bridge: navigate, open_url, dispatch, set_state, storage_write, storage_delete, executed through the adapters, with results and errors returned | C-13          | P2-03        |
| P2-22 | UI control: navigate to any route from the Navigation screen                                                                                                           | C-12          | P2-21        |
| P2-23 | UI control: edit a state value and dispatch an action from the State screen                                                                                            | C-12          | P2-21        |
| P2-24 | UI control: add, edit and delete storage keys from the Storage screen                                                                                                  | C-12          | P2-21        |
| P2-25 | Subscription-based streams: the bridge sends each data type only while a screen or tool subscribes                                                                     | PF-5          | P2-02        |
| P2-26 | Deferred serialization and diffing (batched, idle-time)                                                                                                                | PF-7          | P0-29        |

## Phase 3: Verify loop (provisional)

Goal: an AI assistant verifies its own change without human clicks.

| ID    | Task                                                                                                             | Req | Depends on   |
| ----- | ---------------------------------------------------------------------------------------------------------------- | --- | ------------ |
| P3-01 | MCP driver tools: `navigate`, `open_url`, `dispatch`, `set_state`, `write_storage` on top of the driver protocol | V-1 | P2-21        |
| P3-02 | Scenario API in the bridge: `devlens.scenario(name, fn)`, plus list and run over the protocol                    | V-2 | P3-01        |
| P3-03 | Baseline v2: capture state, storage, nav, network summary and analytics as one artifact                          | V-3 | P2-12        |
| P3-04 | Diff engine v2 across all baseline sections, with volatility filtering                                           | V-3 | P3-03        |
| P3-05 | MCP tools `list_scenarios` and `run_scenario`                                                                    | V-4 | P3-02        |
| P3-06 | MCP tool `verify_against_baseline` with a structured pass/fail result                                            | V-4 | P3-04        |
| P3-07 | Assertion language (path, event, request matchers), plus the MCP tool `assert`                                   | V-5 | P3-04        |
| P3-08 | Manual-flow fallback: `begin_capture` / `end_capture` tools                                                      | V-6 | P3-03        |
| P3-09 | Verify panel in the dashboard: runs, diffs, pass/fail history                                                    | V-4 | P3-06, P1-04 |
| P3-10 | HTML verification report                                                                                         | V-8 | P3-06        |
| P3-11 | Flashlight integration collector (Android perf), with perf deltas in verify results                              | V-7 | P2-14, P3-06 |
| P3-13 | `xctrace` perf collector for iOS simulator and device, same metrics shape as P3-11                               | V-7 | P3-11        |
| P3-12 | End-to-end demo: example app, a seeded bug, and an agent fixing and verifying it. Recorded for README and launch | G3  | P3-06        |

## Phase 4: Extras (provisional)

| ID     | Task                                                               | Req |
| ------ | ------------------------------------------------------------------ | --- |
| P4-01  | Tracking plan file format and validator for analytics events       | X-1 |
| P4-02  | Analytics QA in the dashboard and an MCP tool `validate_analytics` | X-1 |
| P4-03  | Correlation IDs across plugins (action → request → nav → state)    | X-2 |
| P4-04  | Causal timeline screen and an MCP tool `explain_change`            | X-2 |
| P4-05  | Allowlist redaction and per-tool MCP scopes                        | X-3 |
| P4-06+ | One task per additional adapter or collector from C-11             | X-4 |

## Milestones and public moments

| After   | Public moment                                                      |
| ------- | ------------------------------------------------------------------ |
| Phase 0 | First npm release (`0.1.0`), README with a quick start             |
| Phase 1 | Desktop app download with screenshots                              |
| Phase 2 | Expo + Zustand + Expo Router demo, "works with any stack" post     |
| Phase 3 | Verify loop video, launch post (X, LinkedIn, Reddit r/reactnative) |

# Witness: Roadmap

Requirements are defined in [PRD.md](PRD.md). Rules for every task:

- One pull request, about one day of work or less.
- Maps to at least one PRD requirement.
- Gets a design doc in `docs/design/<task-id>-<slug>.md`, written and approved **just before** the task starts (see [design/README.md](../design/README.md)). No code before that.
- Ships with its tests. UI tasks ship component tests.
- Is listed in dependency order: a task depends only on tasks above it.

Status: `todo` · `design` (doc in review) · `approved` (doc approved) · `doing` · `done`.

Phases 0 and 1 are broken down in full. Tasks in Phases 2–4 are provisional and are re-checked at the start of each phase.

**Order:** 0 Foundation → 1 Desktop app and UI → 2 Stack-agnostic core → 3 Verify loop → 4 Extras.

---

## Phase 0: Foundation

Goal: the existing tool is renamed, secure, correct, fast and releasable by a stranger. Small features are added only where security or performance needs them (device approval, self-metrics).

Exit criteria:

- Every F-\* P0 requirement is met.
- PF-1 (Node microbenchmark part), PF-2, PF-3 (bridge side) and PF-4 are met, and the CI overhead gate is on.
- `npm i -g rn-witness-server` and `witness --version` work on a clean machine.
- Version `0.1.0` of `rn-witness`, `rn-witness-server` and `rn-witness-mcp` is published from CI.

| ID                     | Task                                                                                                                                        | Req        | Depends on          | Status |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------- | ------ |
| **Setup**              |                                                                                                                                             |            |                     |        |
| P0-01                  | GitHub Actions CI: lint, type check and tests on every PR                                                                                   | F-18       | –                   | todo   |
| P0-02                  | Rename packages and imports to `rn-witness*` (package names, imports, tsconfig paths, jest maps, Vite alias, lockfile)                      | F-15       | P0-01               | todo   |
| P0-03                  | Rename the CLI binary to `witness`, env vars to `WITNESS_*`, and log prefixes and user-facing strings                                       | F-15       | P0-02               | todo   |
| P0-04                  | Data dir `~/.witness`, with a one-time migration from `~/.rn-devlens`                                                                       | F-15       | P0-03               | todo   |
| P0-05                  | MIT `LICENSE` and `license` fields in every package                                                                                         | F-16       | –                   | todo   |
| P0-06                  | Minimum React Native 0.76 (peer dependency, docs)                                                                                           | F-17       | P0-02               | todo   |
| P0-07                  | CLI `--version` and `--help`                                                                                                                | F-14       | P0-03               | todo   |
| **Server security**    |                                                                                                                                             |            |                     |        |
| P0-08                  | Split `DevLensServer.ts` (297 lines) into bridge-connection and dashboard-connection modules, no behaviour change                           | F-23       | P0-02               | todo   |
| P0-09                  | Reject unknown WebSocket paths: only `/bridge` and `/dashboard` are accepted                                                                | F-1        | P0-08               | design |
| P0-10                  | Loopback-only HTTP, REST and dashboard WebSocket; from the LAN only `/bridge` is reachable; Host header check                               | F-1, F-2   | P0-09               | todo   |
| P0-11                  | Origin check on the dashboard WebSocket and the REST API                                                                                    | F-1        | P0-10               | todo   |
| P0-12                  | Configurable port: `--port` and `WITNESS_PORT` in the server, matching options in bridge and MCP                                            | F-8        | P0-07               | todo   |
| P0-13                  | The server injects config (server URL) into the dashboard. The dashboard stops using `window.location`                                      | F-8        | P0-12               | todo   |
| P0-14                  | Session token: generated at start, written to `~/.witness/session.json` (0600), injected into the dashboard, required on WebSocket and REST | F-1, F-11  | P0-04, P0-11, P0-13 | todo   |
| P0-15                  | MCP remote client reads the token file and sends it                                                                                         | F-11       | P0-14               | todo   |
| **Devices**            |                                                                                                                                             |            |                     |        |
| P0-16                  | Hello handshake: protocol version and device identity from the bridge, mismatch warning                                                     | F-9        | P0-08               | todo   |
| P0-17                  | Bridge connection classification: loopback auto-approved, LAN held as pending                                                               | F-2        | P0-10, P0-16        | todo   |
| P0-18                  | Approval messages, and trusted devices saved in `~/.witness/trusted-devices.json`                                                           | F-2        | P0-04, P0-17        | todo   |
| P0-19                  | Minimal approval prompt in the current dashboard (replaced in Phase 1)                                                                      | F-2        | P0-18               | todo   |
| **Bridge correctness** |                                                                                                                                             |            |                     |        |
| P0-20                  | Redact sensitive headers in the network plugin, with a config flag to turn it off                                                           | F-3        | P0-02               | todo   |
| P0-21                  | Fetch wrapper: Witness errors never fail or change a successful request                                                                     | F-4        | P0-02               | todo   |
| P0-22                  | Saga monitor: every callback wrapped in try/catch                                                                                           | F-4        | P0-02               | todo   |
| P0-23                  | Redux plugin: never send a function as the action type                                                                                      | F-4        | P0-02               | todo   |
| P0-24                  | Deduplicate fetch and XHR capture so each request is recorded once                                                                          | F-5        | P0-21               | todo   |
| P0-25                  | Bound full state, snapshot and nav payloads with the existing truncation utilities                                                          | F-6        | P0-02               | todo   |
| P0-26                  | Saved snapshots and baselines mask encrypted-storage values, and files are written with mode 0600                                           | F-12       | P0-04               | todo   |
| **Packaging**          |                                                                                                                                             |            |                     |        |
| P0-27                  | Bundle `shared` into `mcp` and `server` with tsup and remove the runtime dependency                                                         | F-7        | P0-02               | todo   |
| P0-28                  | Clean-machine install check in CI: pack, install into a temp prefix, run `witness --version`                                                | F-7        | P0-01, P0-07, P0-27 | todo   |
| **Performance**        |                                                                                                                                             |            |                     |        |
| P0-29                  | Benchmark harness (Node microbenchmark): large state, 1k dispatches, 200 requests, nav changes. Records today's numbers                     | PF-2       | P0-02               | todo   |
| P0-30                  | Bridge self-metrics: time spent in Witness code and bytes sent, in a periodic `bridge_stats` message                                        | PF-3       | P0-16               | todo   |
| P0-31                  | Split StateStore into `BoundedArray` and `Observable` (the SOLID rule), no behaviour change                                                 | PF-4       | P0-27               | todo   |
| P0-32                  | Server applies state diffs to keep current state. The bridge sends full state when a diff was truncated                                     | PF-4       | P0-31               | todo   |
| P0-33                  | Remove the periodic full-state sync                                                                                                         | PF-4       | P0-29, P0-32        | todo   |
| P0-34                  | Navigation plugin sends nav state only when it changes, without deep cloning                                                                | PF-4, F-6  | P0-29               | todo   |
| P0-35                  | CI overhead gate on the PF-1 budget (Node microbenchmark part)                                                                              | PF-1, PF-2 | P0-24, P0-33, P0-34 | todo   |
| **MCP**                |                                                                                                                                             |            |                     |        |
| P0-36                  | `query_state` reads the live app in remote mode too                                                                                         | F-13       | P0-15               | todo   |
| P0-37                  | MCP works whether it starts before or after the server, and reconnects indefinitely with backoff                                            | F-10       | P0-15               | todo   |
| P0-38                  | MCP server info reports the real package version                                                                                            | F-14       | P0-27               | todo   |
| P0-39                  | Rename `get_metro_*` tools to `get_console_logs`, `get_console_errors`, `get_status`. Delete the dead `MetroReader` and `reporter.cjs`      | F-23       | P0-02               | todo   |
| **Release**            |                                                                                                                                             |            |                     |        |
| P0-40                  | Production bundle test: the bridge is absent from a release build of a sample bundle                                                        | F-22       | P0-01               | todo   |
| P0-41                  | Release pipeline: changesets, versioning policy, generated changelog, npm publish from CI with provenance                                   | F-19       | P0-01, P0-27        | todo   |
| P0-42                  | Repo files: CONTRIBUTING, SECURITY, code of conduct, issue and PR templates                                                                 | F-20       | –                   | todo   |
| P0-43                  | Privacy statement, and an off switch for the update check                                                                                   | F-21       | P0-03               | todo   |
| P0-44                  | README rewrite with a quick start for Witness                                                                                               | F-20       | P0-39               | todo   |
| P0-45                  | Docs final pass: CLAUDE.md, ARCHITECTURE.md, package READMEs, remove the duplicate architecture doc                                         | F-23       | P0-01…P0-44         | todo   |
| P0-46                  | First public release `0.1.0`                                                                                                                | F-19       | P0-45               | todo   |

## Phase 1: Desktop app and UI

Goal: one installable desktop app with a clear, professional dashboard built around the generic data model. Until Phase 2, today's data is mapped into that model by a mapper in the dashboard.

Exit criteria:

- D-1, D-2 (shell with places for collectors and verify), D-3, D-4, D-6, D-8, D-9, D-10, D-11 and D-12 are met.
- PF-3 (UI side) and PF-6 are met.
- A signed macOS build, a Windows build and a Linux build install, start the server, and an existing app connects to them.

| ID                        | Task                                                                                                                     | Req       | Depends on                                            | Status |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------- | ----------------------------------------------------- | ------ |
| **Design**                |                                                                                                                          |           |                                                       |        |
| P1-01                     | Visual direction: two or three mockup directions in the visual companion, owner picks one                                | D-2       | –                                                     | todo   |
| P1-02                     | Design tokens doc: colour, type, spacing, components' states                                                             | D-2       | P1-01                                                 | todo   |
| P1-03                     | Information architecture: screens, navigation, where devices, sources, stores, collectors and verify live                | D-2       | P1-01                                                 | todo   |
| P1-04                     | Dashboard view model: generic types (StateSource, StorageStore, CollectorStream) plus a mapper from today's protocol     | D-2       | P1-03                                                 | todo   |
| P1-05                     | Split the Zustand store into domain slices (the SOLID rule)                                                              | D-2       | P1-04                                                 | todo   |
| **Shell and components**  |                                                                                                                          |           |                                                       |        |
| P1-06                     | Theme tokens in MUI and the layout shell: sidebar, top bar, empty places for collectors and verify                       | D-2       | P1-02, P1-03                                          | todo   |
| P1-07                     | JsonTree in the new design, with tests                                                                                   | D-2, D-9  | P1-06                                                 | todo   |
| P1-08                     | FlatDiffView in the new design, with tests                                                                               | D-2, D-9  | P1-06                                                 | todo   |
| P1-09                     | SearchField, EmptyState and ResizablePanel in the new design, with tests                                                 | D-2, D-9  | P1-06                                                 | todo   |
| **Screens**               |                                                                                                                          |           |                                                       |        |
| P1-10                     | State screen: action list                                                                                                | D-2, D-9  | P1-05, P1-07…P1-09                                    | todo   |
| P1-11                     | State screen: action detail and state tree                                                                               | D-2, D-9  | P1-10                                                 | todo   |
| P1-12                     | Network screen                                                                                                           | D-2, D-9  | P1-05, P1-07…P1-09                                    | todo   |
| P1-13                     | Navigation screen                                                                                                        | D-2, D-9  | P1-05, P1-07…P1-09                                    | todo   |
| P1-14                     | Storage screen with named stores                                                                                         | D-2, D-9  | P1-05, P1-07…P1-09                                    | todo   |
| P1-15                     | Console screen                                                                                                           | D-2, D-9  | P1-05, P1-09                                          | todo   |
| P1-16                     | Analytics screen                                                                                                         | D-2, D-9  | P1-05, P1-07, P1-09                                   | todo   |
| **Multiple devices**      |                                                                                                                          |           |                                                       |        |
| P1-17                     | Server keeps a separate session per connected device                                                                     | D-10      | P0-16                                                 | todo   |
| P1-18                     | MCP tools take an optional device, and a new `list_devices` tool                                                         | D-10      | P1-17                                                 | todo   |
| P1-19                     | Devices screen: list, approval prompts, device switcher                                                                  | D-4, D-10 | P0-19, P1-06, P1-17                                   | todo   |
| **Desktop shell**         |                                                                                                                          |           |                                                       |        |
| P1-20                     | Electron package: the main process starts the server, the window loads the dashboard                                     | D-1       | P0-13                                                 | todo   |
| P1-21                     | Electron injects the server URL and session token into the dashboard                                                     | D-1       | P1-20, P0-14                                          | todo   |
| P1-22                     | The desktop app installs the `witness` command for stdio MCP clients                                                     | D-12      | P1-20                                                 | todo   |
| **AI assistants**         |                                                                                                                          |           |                                                       |        |
| P1-23                     | MCP over Streamable HTTP, requiring the session token and an Origin check                                                | D-3, D-11 | P0-14, P0-27                                          | todo   |
| P1-24                     | Config writer framework and JSON-config clients: Claude Code, Claude Desktop, Cursor, Windsurf, VS Code, Gemini CLI, Zed | D-3       | P1-22, P1-23                                          | todo   |
| P1-25                     | Config writer for Codex (TOML)                                                                                           | D-3       | P1-24                                                 | todo   |
| P1-26                     | "Connect AI assistant" screen                                                                                            | D-3, D-9  | P1-06, P1-25                                          | todo   |
| **React Native DevTools** |                                                                                                                          |           |                                                       |        |
| P1-27                     | Discover debug targets through Metro                                                                                     | D-8       | P1-20                                                 | todo   |
| P1-28                     | Show the official DevTools frontend as a screen                                                                          | D-8       | P1-27                                                 | todo   |
| P1-29                     | Edge cases: no Metro, several targets, reconnect after reload                                                            | D-8       | P1-28                                                 | todo   |
| **Overhead and control**  |                                                                                                                          |           |                                                       |        |
| P1-30                     | Overhead indicator in the top bar with a detail popover                                                                  | PF-3, D-9 | P0-30, P1-06                                          | todo   |
| P1-31                     | Bridge pause and resume messages (capture stops in the app)                                                              | PF-6      | P0-16                                                 | todo   |
| P1-32                     | Pause and resume control in the UI                                                                                       | PF-6, D-9 | P1-06, P1-31                                          | todo   |
| P1-33                     | Onboarding empty state with the setup snippet                                                                            | D-5, D-9  | P1-06                                                 | todo   |
| **Packaging**             |                                                                                                                          |           |                                                       |        |
| P1-34                     | macOS build with electron-builder (unsigned)                                                                             | D-1       | P1-20                                                 | todo   |
| P1-35                     | macOS signing and notarization in CI                                                                                     | D-6       | P1-34                                                 | todo   |
| P1-36                     | Auto-update                                                                                                              | D-6       | P1-35                                                 | todo   |
| P1-37                     | Windows build (unsigned) and SmartScreen instructions                                                                    | D-1, D-6  | P1-34                                                 | todo   |
| P1-38                     | Linux build (AppImage and deb)                                                                                           | D-1       | P1-34                                                 | todo   |
| **Finish**                |                                                                                                                          |           |                                                       |        |
| P1-39                     | Usability review of every screen against the D-9 checklist, and fixes                                                    | D-9       | P1-11…P1-16, P1-19, P1-26, P1-28, P1-30, P1-32, P1-33 | todo   |
| P1-40                     | Desktop release: download links and screenshots in the README                                                            | D-1       | P1-35…P1-39                                           | todo   |

## Phase 2: Stack-agnostic core (provisional)

Goal: works with any state, navigation and storage library, on bare RN and Expo. The UI can change the app. Native logs come from the host.

Exit criteria: C-1 to C-9, C-12, C-13 and C-15 are met; PF-1 is met on-device in the example apps; both example apps run in CI.

| ID                                  | Task                                                                                              | Req        | Depends on                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- | ---------- | --------------------------------- |
| **Interfaces and protocol**         |                                                                                                   |            |                                   |
| P2-01                               | `StateAdapter` interface and its shared contract tests                                            | C-1        | P1-04                             |
| P2-02                               | `NavigationAdapter` interface and contract tests                                                  | C-2        | P1-04                             |
| P2-03                               | `StorageAdapter` interface and contract tests                                                     | C-3        | P1-04                             |
| P2-04                               | Bridge config API and plugin registry: `connectDevTools({ state, navigation, storage, plugins })` | C-1…C-3    | P2-01…P2-03                       |
| P2-05                               | Protocol v2 types in `shared`, implementing the Phase 1 view model                                | C-5        | P2-01…P2-03                       |
| P2-06                               | v1 compatibility shim in the server                                                               | C-5        | P2-05                             |
| **Adapters**                        |                                                                                                   |            |                                   |
| P2-07                               | Redux adapter                                                                                     | C-6        | P2-04                             |
| P2-08                               | Redux Saga sub-adapter                                                                            | C-6        | P2-07                             |
| P2-09                               | Zustand adapter                                                                                   | C-6        | P2-04                             |
| P2-10                               | React Navigation adapter                                                                          | C-6        | P2-04                             |
| P2-11                               | Expo Router adapter                                                                               | C-6, C-8   | P2-10                             |
| P2-12                               | MMKV adapter                                                                                      | C-6        | P2-04                             |
| P2-13                               | AsyncStorage adapter                                                                              | C-6        | P2-04                             |
| P2-14                               | expo-secure-store adapter                                                                         | C-6        | P2-04                             |
| P2-15                               | Drop required peer deps; subpath export per adapter (`rn-witness/redux` …)                        | C-9        | P2-07…P2-14                       |
| **Server, MCP and dashboard on v2** |                                                                                                   |            |                                   |
| P2-16                               | Server stores and snapshots use protocol v2                                                       | C-5        | P2-06                             |
| P2-17                               | MCP tools use protocol v2                                                                         | C-5        | P2-16                             |
| P2-18                               | Dashboard mapper switches from v1 to v2                                                           | C-5        | P2-16                             |
| **Host collectors**                 |                                                                                                   |            |                                   |
| P2-19                               | `HostCollector` interface and collector stream messages                                           | C-4        | P2-05                             |
| P2-20                               | Android native logs (`adb logcat`, filtered by app process)                                       | C-7        | P2-19                             |
| P2-21                               | iOS simulator native logs (`simctl spawn log stream`)                                             | C-7        | P2-19                             |
| P2-22                               | Native logs screen and MCP tool `get_native_logs`                                                 | C-7        | P2-20, P2-21                      |
| **Expo and examples**               |                                                                                                   |            |                                   |
| P2-23                               | Host detection with public RN APIs only; Expo LAN and tunnel; docs                                | C-8, C-15  | P2-04                             |
| P2-24                               | Example app in CI: bare RN, Redux, Saga, React Navigation, MMKV                                   | C-6        | P2-08, P2-10, P2-12, P2-15        |
| P2-25                               | Example app in CI: Expo, Zustand, Expo Router, AsyncStorage, secure-store                         | C-6, C-8   | P2-09, P2-11, P2-13, P2-14, P2-15 |
| P2-26                               | Expo Go check with the JS-only adapters                                                           | C-8        | P2-25                             |
| P2-27                               | On-device benchmark in the example apps, added to the CI gate                                     | PF-1, PF-2 | P2-24, P2-25                      |
| P2-28                               | Configurable diff volatility patterns, with an RTK Query preset                                   | C-10       | P2-17                             |
| P2-29                               | Timed onboarding check: fresh Expo app to first captured event                                    | C-8        | P2-25                             |
| **Driver and UI controls**          |                                                                                                   |            |                                   |
| P2-30                               | Driver: navigation commands (`navigate`, `open_url`)                                              | C-13       | P2-10                             |
| P2-31                               | Driver: state commands (`dispatch`, `set_state`)                                                  | C-13       | P2-07, P2-09                      |
| P2-32                               | Driver: storage commands (`storage_write`, `storage_delete`)                                      | C-13       | P2-12…P2-14                       |
| P2-33                               | UI: navigate to a route from the Navigation screen                                                | C-12       | P2-18, P2-30                      |
| P2-34                               | UI: edit a state value and dispatch an action                                                     | C-12       | P2-18, P2-31                      |
| P2-35                               | UI: add, edit and delete storage keys                                                             | C-12       | P2-18, P2-32                      |
| **More capture and performance**    |                                                                                                   |            |                                   |
| P2-36                               | Saga effects in the State screen, and an MCP tool                                                 | C-14       | P2-08, P2-18                      |
| P2-37                               | Network capture for `expo/fetch`                                                                  | C-16       | P2-25                             |
| P2-38                               | Subscription-based streams                                                                        | PF-5       | P2-16                             |
| P2-39                               | Deferred serialization and diffing                                                                | PF-7       | P2-27                             |

## Phase 3: Verify loop (provisional)

Goal: an AI assistant verifies its own change without human clicks.

Exit criteria: V-1 to V-6, V-9 and V-10 are met; the demo video is public.

| ID    | Task                                                                                     | Req  | Depends on                 |
| ----- | ---------------------------------------------------------------------------------------- | ---- | -------------------------- |
| P3-01 | Per-device setting that turns MCP write tools on (off by default)                        | V-9  | P1-18                      |
| P3-02 | MCP driver tools: `navigate`, `open_url`, `dispatch`, `set_state`, `write_storage`       | V-1  | P2-30…P2-32, P3-01         |
| P3-03 | Scenario API in the bridge: `witness.scenario(name, fn)`                                 | V-2  | P2-04                      |
| P3-04 | Scenario list and run over the protocol                                                  | V-2  | P3-03                      |
| P3-05 | Baseline v2: state, storage, nav, network summary and analytics in one artifact          | V-3  | P2-16                      |
| P3-06 | Diff engine v2 across all baseline sections, with volatility filtering                   | V-3  | P3-05, P2-28               |
| P3-07 | MCP tools `list_scenarios` and `run_scenario`                                            | V-4  | P3-01, P3-04               |
| P3-08 | MCP tools `save_baseline` and `verify_against_baseline`, with a structured pass/fail     | V-4  | P3-06                      |
| P3-09 | Assertion matchers (path, event, request)                                                | V-5  | P3-05                      |
| P3-10 | MCP tool `assert`                                                                        | V-5  | P3-09                      |
| P3-11 | Manual fallback: `begin_capture` and `end_capture` tools                                 | V-6  | P3-05                      |
| P3-12 | Verify panel in the dashboard: runs, diffs, pass/fail history                            | V-4  | P3-08                      |
| P3-13 | HTML verification report                                                                 | V-8  | P3-08                      |
| P3-14 | End-to-end demo: example app with a seeded bug, an agent fixes and verifies it, recorded | V-10 | P3-02, P3-07, P3-08, P3-10 |
| P3-15 | Flashlight collector (Android perf)                                                      | V-7  | P2-19                      |
| P3-16 | Perf deltas in verify results                                                            | V-7  | P3-08, P3-15               |
| P3-17 | `xctrace` collector (iOS simulator and device), same metrics shape                       | V-7  | P3-16                      |
| P3-18 | Launch: README update, video, posts (X, LinkedIn, r/reactnative)                         | V-10 | P3-14                      |

## Phase 4: Extras (provisional)

| ID     | Task                                                               | Req       | Depends on |
| ------ | ------------------------------------------------------------------ | --------- | ---------- |
| P4-01  | Tracking plan file format and validator for analytics events       | X-1       | P2-17      |
| P4-02  | Analytics QA in the dashboard and an MCP tool `validate_analytics` | X-1       | P4-01      |
| P4-03  | Correlation IDs across plugins (action → request → nav → state)    | X-2       | P2-16      |
| P4-04  | Causal timeline screen and an MCP tool `explain_change`            | X-2       | P4-03      |
| P4-05  | Allowlist redaction                                                | X-3       | P2-16      |
| P4-06  | Per-tool MCP scopes                                                | X-3       | P3-01      |
| P4-07  | Dark and light themes                                              | D-7       | P1-06      |
| P4-08  | Documentation site                                                 | X-5       | P0-44      |
| P4-09+ | One task per adapter or collector from C-11                        | X-4, C-11 | P2-15      |

## Milestones and public moments

| After   | Public moment                                                  |
| ------- | -------------------------------------------------------------- |
| Phase 0 | First npm release `0.1.0`, README with a quick start           |
| Phase 1 | Desktop app download with screenshots                          |
| Phase 2 | Expo + Zustand + Expo Router demo, "works with any stack" post |
| Phase 3 | Verify loop video and launch posts                             |

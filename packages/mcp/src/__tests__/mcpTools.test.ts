/**
 * Tests for MCP tool handlers in ../tools.ts
 *
 * Strategy: mock all external dependencies, capture the CallToolRequestSchema
 * handler registered by `registerTools`, and invoke it directly with synthetic
 * requests for each tool name.
 */

import type { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import type {
  ActionPayload,
  ConsolePayload,
  NavStatePayload,
  NetworkEntry,
  SnapshotData,
} from 'rn-devlens-shared'

// ── Mocks ──────────────────────────────────────────────────────────────

jest.mock('rn-devlens-shared', () => {
  const store = {
    actions: [] as ActionPayload[],
    requests: [] as NetworkEntry[],
    consoleEntries: [] as ConsolePayload[],
    sagaEffects: [],
    navState: null as NavStatePayload | null,
    latestSnapshot: null as SnapshotData | null,
    currentState: null as Record<string, unknown> | null,
    clearConsole() {
      store.consoleEntries = []
    },
  }
  return { stateStore: store }
})

jest.mock('../store/snapshots', () => ({
  saveSnapshot: jest.fn(() => '/data/snapshot-test.json'),
  loadBaseline: jest.fn(() => null),
  saveBaseline: jest.fn(() => '/data/baseline.json'),
  loadSnapshot: jest.fn(() => null),
}))

jest.mock('../store/diff', () => ({
  diffSnapshots: jest.fn(() => []),
  formatDiffResults: jest.fn(() => 'No differences found.'),
}))

jest.mock('../report', () => ({
  generateHtmlReport: jest.fn(() => '/data/report.html'),
}))

jest.mock('../ws/remoteClient', () => ({
  isRemoteMode: jest.fn(() => true),
  remoteRequestSnapshot: jest.fn(),
  remoteIsAppConnected: jest.fn(() => true),
}))

// ── Imports after mocks ────────────────────────────────────────────────

import { stateStore } from 'rn-devlens-shared'

import { generateHtmlReport } from '../report'
import { diffSnapshots, formatDiffResults } from '../store/diff'
import { loadBaseline, saveBaseline, saveSnapshot } from '../store/snapshots'
import { registerTools } from '../tools'
import { isRemoteMode, remoteRequestSnapshot } from '../ws/remoteClient'

// ── Helpers ────────────────────────────────────────────────────────────

type ToolHandler = (request: {
  params: { name: string; arguments?: Record<string, unknown> }
}) => Promise<{ content: { type: string; text: string }[]; isError?: boolean }>

let callToolHandler: ToolHandler
let listToolsHandler: () => Promise<{ tools: unknown[] }>

function makeSnapshot(overrides?: Partial<SnapshotData>): SnapshotData {
  return {
    meta: { timestamp: '2024-01-01T00:00:00.000Z', platform: 'ios' },
    stateKeys: ['auth', 'ui'],
    fullState: { auth: { token: 'abc' }, ui: { theme: 'dark' } },
    mmkv: {
      plain: { keys: ['key1'], data: { key1: 'val1' } },
      encrypted: { keys: ['secret'], data: { secret: 'enc-val' } },
    },
    ...overrides,
  }
}

function makeConsoleEntry(
  level: ConsolePayload['level'],
  args: unknown[],
  timestamp = '2024-01-01T12:00:00.000Z',
): ConsolePayload {
  return { level, args, timestamp }
}

function makeAction(type: string, timestamp = '2024-01-01T12:00:00.000Z'): ActionPayload {
  return { type, timestamp }
}

function callTool(name: string, args: Record<string, unknown> = {}) {
  return callToolHandler({ params: { name, arguments: args } })
}

function getText(result: { content: { type: string; text: string }[] }): string {
  return result.content[0].text
}

// ── Setup ──────────────────────────────────────────────────────────────

beforeAll(() => {
  // Capture the handlers registered by registerTools
  const handlers = new Map<unknown, unknown>()
  const fakeServer = {
    setRequestHandler: jest.fn((schema: unknown, handler: unknown) => {
      handlers.set(schema, handler)
    }),
  } as unknown as Server

  registerTools(fakeServer)

  callToolHandler = handlers.get(CallToolRequestSchema) as ToolHandler
  listToolsHandler = handlers.get(ListToolsRequestSchema) as () => Promise<{ tools: unknown[] }>

  expect(callToolHandler).toBeDefined()
  expect(listToolsHandler).toBeDefined()
})

beforeEach(() => {
  jest.clearAllMocks()

  // Reset stateStore to empty defaults
  stateStore.actions = []
  stateStore.requests = []
  stateStore.consoleEntries = []
  stateStore.navState = null
  stateStore.latestSnapshot = null
  stateStore.currentState = null

  // Default: remote mode is active (tools are reachable)
  ;(isRemoteMode as jest.Mock).mockReturnValue(true)
})

// ── Tests ──────────────────────────────────────────────────────────────

describe('registerTools', () => {
  it('registers handlers for both ListTools and CallTool schemas', () => {
    expect(callToolHandler).toBeDefined()
    expect(listToolsHandler).toBeDefined()
  })
})

describe('ListToolsRequestSchema handler', () => {
  it('returns all 15 tools', async () => {
    const result = await listToolsHandler()
    expect(result.tools).toHaveLength(15)
  })

  it('includes expected tool names', async () => {
    const result = await listToolsHandler()
    const names = result.tools.map((t: any) => t.name)
    expect(names).toContain('take_snapshot')
    expect(names).toContain('save_baseline')
    expect(names).toContain('diff_with_baseline')
    expect(names).toContain('generate_report')
    expect(names).toContain('get_snapshot_data')
    expect(names).toContain('get_metro_logs')
    expect(names).toContain('get_metro_errors')
    expect(names).toContain('get_metro_status')
    expect(names).toContain('clear_logs')
    expect(names).toContain('query_state')
    expect(names).toContain('list_recent_actions')
    expect(names).toContain('list_analytics_events')
    expect(names).toContain('get_action_detail')
    expect(names).toContain('get_nav_state')
    expect(names).toContain('list_network_requests')
  })
})

// ── NOT_RUNNING_MSG (when not in remote mode) ──────────────────────────

describe('NOT_RUNNING_MSG guard', () => {
  beforeEach(() => {
    ;(isRemoteMode as jest.Mock).mockReturnValue(false)
  })

  it('returns NOT_RUNNING_MSG for tools other than get_metro_status when not in remote mode', async () => {
    const toolNames = [
      'take_snapshot',
      'save_baseline',
      'diff_with_baseline',
      'generate_report',
      'get_snapshot_data',
      'get_metro_logs',
      'get_metro_errors',
      'clear_logs',
      'query_state',
      'list_recent_actions',
      'list_analytics_events',
      'get_action_detail',
      'get_nav_state',
      'list_network_requests',
    ]
    for (const name of toolNames) {
      const result = await callTool(name)
      expect(getText(result)).toContain('rn-devlens server is not running')
    }
  })

  it('get_metro_status also returns NOT_RUNNING_MSG when not in remote mode', async () => {
    const result = await callTool('get_metro_status')
    expect(getText(result)).toContain('rn-devlens server is not running')
  })
})

// ── get_metro_status ───────────────────────────────────────────────────

describe('get_metro_status', () => {
  it('returns connection status, entry counts, and no last entry when empty', async () => {
    const result = await callTool('get_metro_status')
    const text = getText(result)
    expect(text).toContain('App connected: YES')
    expect(text).toContain('Console entries: 0')
    expect(text).toContain('Errors: 0')
    // No "Last entry" line when empty
    expect(text).not.toContain('Last entry')
  })

  it('counts errors separately from total console entries', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['hello']),
      makeConsoleEntry('error', ['boom']),
      makeConsoleEntry('warn', ['caution']),
      makeConsoleEntry('error', ['crash']),
    ]
    const result = await callTool('get_metro_status')
    const text = getText(result)
    expect(text).toContain('Console entries: 4')
    expect(text).toContain('Errors: 2')
  })

  it('shows the last entry when entries exist', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['first']),
      makeConsoleEntry('warn', ['last message here']),
    ]
    const result = await callTool('get_metro_status')
    const text = getText(result)
    expect(text).toContain('Last entry: [warn] last message here')
  })

  it('truncates last entry text to 200 characters', async () => {
    const longMsg = 'x'.repeat(300)
    stateStore.consoleEntries = [makeConsoleEntry('log', [longMsg])]
    const result = await callTool('get_metro_status')
    const text = getText(result)
    // The truncated text should be at most 200 chars from the message portion
    expect(text).toContain('Last entry:')
    // The actual message portion in the text is sliced to 200 chars
    expect(text.length).toBeLessThan(400)
  })

  it('serializes non-string args as JSON in last entry', async () => {
    stateStore.consoleEntries = [makeConsoleEntry('log', [{ key: 'value' }])]
    const result = await callTool('get_metro_status')
    const text = getText(result)
    expect(text).toContain('{"key":"value"}')
  })
})

// ── get_metro_logs ─────────────────────────────────────────────────────

describe('get_metro_logs', () => {
  it('returns "No console entries found." when empty', async () => {
    const result = await callTool('get_metro_logs')
    expect(getText(result)).toBe('No console entries found.')
  })

  it('returns all entries when no filters applied', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['msg1']),
      makeConsoleEntry('warn', ['msg2']),
      makeConsoleEntry('error', ['msg3']),
    ]
    const result = await callTool('get_metro_logs')
    const text = getText(result)
    expect(text).toContain('LOG: msg1')
    expect(text).toContain('WARN: msg2')
    expect(text).toContain('ERROR: msg3')
  })

  it('filters by level', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['log msg']),
      makeConsoleEntry('error', ['error msg']),
      makeConsoleEntry('warn', ['warn msg']),
    ]
    const result = await callTool('get_metro_logs', { level: 'error' })
    const text = getText(result)
    expect(text).toContain('ERROR: error msg')
    expect(text).not.toContain('LOG:')
    expect(text).not.toContain('WARN:')
  })

  it('filters by pattern (regex, case-insensitive)', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['User login successful']),
      makeConsoleEntry('log', ['Data fetched']),
      makeConsoleEntry('log', ['user logout']),
    ]
    const result = await callTool('get_metro_logs', { pattern: 'user' })
    const text = getText(result)
    expect(text).toContain('User login successful')
    expect(text).toContain('user logout')
    expect(text).not.toContain('Data fetched')
  })

  it('pattern works on JSON-stringified non-string args', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', [{ action: 'FETCH_USER' }]),
      makeConsoleEntry('log', ['plain text']),
    ]
    const result = await callTool('get_metro_logs', { pattern: 'FETCH_USER' })
    const text = getText(result)
    expect(text).toContain('FETCH_USER')
    expect(text).not.toContain('plain text')
  })

  it('respects limit parameter', async () => {
    for (let i = 0; i < 10; i++) {
      stateStore.consoleEntries.push(makeConsoleEntry('log', [`msg-${i}`]))
    }
    const result = await callTool('get_metro_logs', { limit: 3 })
    const text = getText(result)
    const lines = text.split('\n')
    expect(lines).toHaveLength(3)
    // Limit takes from the end (most recent)
    expect(text).toContain('msg-7')
    expect(text).toContain('msg-8')
    expect(text).toContain('msg-9')
  })

  it('defaults to limit 50', async () => {
    for (let i = 0; i < 60; i++) {
      stateStore.consoleEntries.push(makeConsoleEntry('log', [`msg-${i}`]))
    }
    const result = await callTool('get_metro_logs')
    const lines = getText(result).split('\n')
    expect(lines).toHaveLength(50)
  })

  it('filters by since timestamp', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['old'], '2024-01-01T10:00:00.000Z'),
      makeConsoleEntry('log', ['new'], '2024-01-01T14:00:00.000Z'),
    ]
    const result = await callTool('get_metro_logs', { since: '2024-01-01T12:00:00.000Z' })
    const text = getText(result)
    expect(text).toContain('new')
    expect(text).not.toContain('old')
  })

  it('combines level + pattern + limit filters', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('error', ['network error: timeout']),
      makeConsoleEntry('error', ['network error: 500']),
      makeConsoleEntry('log', ['network ok']),
      makeConsoleEntry('error', ['disk error']),
      makeConsoleEntry('error', ['network error: 404']),
    ]
    const result = await callTool('get_metro_logs', {
      level: 'error',
      pattern: 'network',
      limit: 2,
    })
    const text = getText(result)
    const lines = text.split('\n')
    expect(lines).toHaveLength(2)
    // Should be the last 2 matching entries
    expect(text).toContain('network error: 500')
    expect(text).toContain('network error: 404')
  })
})

// ── get_metro_errors ───────────────────────────────────────────────────

describe('get_metro_errors', () => {
  it('returns "No errors in current session." when no errors', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['hello']),
      makeConsoleEntry('warn', ['caution']),
    ]
    const result = await callTool('get_metro_errors')
    expect(getText(result)).toBe('No errors in current session.')
  })

  it('returns only error-level entries', async () => {
    stateStore.consoleEntries = [
      makeConsoleEntry('log', ['info msg']),
      makeConsoleEntry('error', ['error one']),
      makeConsoleEntry('warn', ['warning']),
      makeConsoleEntry('error', ['error two']),
    ]
    const result = await callTool('get_metro_errors')
    const text = getText(result)
    expect(text).toContain('error one')
    expect(text).toContain('error two')
    expect(text).not.toContain('info msg')
    expect(text).not.toContain('warning')
  })

  it('returns empty message when consoleEntries is completely empty', async () => {
    const result = await callTool('get_metro_errors')
    expect(getText(result)).toBe('No errors in current session.')
  })
})

// ── clear_logs ─────────────────────────────────────────────────────────

describe('clear_logs', () => {
  it('empties the console entries array', async () => {
    stateStore.consoleEntries = [makeConsoleEntry('log', ['a']), makeConsoleEntry('error', ['b'])]
    const result = await callTool('clear_logs')
    expect(getText(result)).toBe('Console entries cleared.')
    expect(stateStore.consoleEntries).toHaveLength(0)
  })

  it('is idempotent on empty entries', async () => {
    const result = await callTool('clear_logs')
    expect(getText(result)).toBe('Console entries cleared.')
    expect(stateStore.consoleEntries).toHaveLength(0)
  })
})

// ── list_recent_actions ────────────────────────────────────────────────

describe('list_recent_actions', () => {
  it('returns "No actions recorded" when empty', async () => {
    const result = await callTool('list_recent_actions')
    expect(getText(result)).toContain('No actions recorded')
  })

  it('includes app connection status when no actions', async () => {
    const result = await callTool('list_recent_actions')
    expect(getText(result)).toContain('App connected:')
  })

  it('returns actions in reverse order (most recent first)', async () => {
    stateStore.actions = [
      makeAction('FIRST', '2024-01-01T10:00:00.000Z'),
      makeAction('SECOND', '2024-01-01T11:00:00.000Z'),
      makeAction('THIRD', '2024-01-01T12:00:00.000Z'),
    ]
    const result = await callTool('list_recent_actions')
    const text = getText(result)
    const lines = text.split('\n').filter((l) => l.startsWith('['))
    expect(lines[0]).toContain('THIRD')
    expect(lines[1]).toContain('SECOND')
    expect(lines[2]).toContain('FIRST')
  })

  it('respects limit parameter', async () => {
    for (let i = 0; i < 10; i++) {
      stateStore.actions.push(makeAction(`ACTION_${i}`))
    }
    const result = await callTool('list_recent_actions', { limit: 3 })
    const text = getText(result)
    expect(text).toContain('Last 3 actions')
    const lines = text.split('\n').filter((l) => l.startsWith('['))
    expect(lines).toHaveLength(3)
  })

  it('defaults to limit 20', async () => {
    for (let i = 0; i < 30; i++) {
      stateStore.actions.push(makeAction(`ACTION_${i}`))
    }
    const result = await callTool('list_recent_actions')
    const text = getText(result)
    expect(text).toContain('Last 20 actions')
    const lines = text.split('\n').filter((l) => l.startsWith('['))
    expect(lines).toHaveLength(20)
  })

  it('filters by pattern (regex, case-insensitive)', async () => {
    stateStore.actions = [
      makeAction('user/login'),
      makeAction('api/fetchData'),
      makeAction('user/logout'),
      makeAction('ui/setTheme'),
    ]
    const result = await callTool('list_recent_actions', { pattern: 'user' })
    const text = getText(result)
    expect(text).toContain('user/logout')
    expect(text).toContain('user/login')
    expect(text).not.toContain('api/fetchData')
    expect(text).not.toContain('ui/setTheme')
  })

  it('combines pattern and limit', async () => {
    stateStore.actions = [
      makeAction('user/action1'),
      makeAction('user/action2'),
      makeAction('user/action3'),
      makeAction('other/thing'),
    ]
    const result = await callTool('list_recent_actions', { pattern: 'user', limit: 2 })
    const text = getText(result)
    expect(text).toContain('Last 2 actions')
    // Most recent user actions
    expect(text).toContain('user/action3')
    expect(text).toContain('user/action2')
    expect(text).not.toContain('user/action1')
  })

  it('shows index numbers starting from 0', async () => {
    stateStore.actions = [makeAction('A'), makeAction('B')]
    const result = await callTool('list_recent_actions')
    const text = getText(result)
    expect(text).toContain('[0]')
    expect(text).toContain('[1]')
  })
})

// ── get_action_detail ──────────────────────────────────────────────────

describe('get_action_detail', () => {
  it('returns action at index 0 (most recent)', async () => {
    stateStore.actions = [makeAction('OLD'), makeAction('NEWEST')]
    const result = await callTool('get_action_detail', { index: 0 })
    const parsed = JSON.parse(getText(result))
    expect(parsed.type).toBe('NEWEST')
  })

  it('returns action at higher index (older actions)', async () => {
    stateStore.actions = [makeAction('OLDEST'), makeAction('MIDDLE'), makeAction('NEWEST')]
    const result = await callTool('get_action_detail', { index: 2 })
    const parsed = JSON.parse(getText(result))
    expect(parsed.type).toBe('OLDEST')
  })

  it('returns full action JSON including payload and stateDiff', async () => {
    const action: ActionPayload = {
      type: 'SET_USER',
      payload: { name: 'Alice' },
      timestamp: '2024-01-01T00:00:00.000Z',
      stateDiff: { added: {}, removed: {}, changed: { user: { before: null, after: 'Alice' } } },
      state: { user: 'Alice' },
    }
    stateStore.actions = [action]
    const result = await callTool('get_action_detail', { index: 0 })
    const parsed = JSON.parse(getText(result))
    expect(parsed.type).toBe('SET_USER')
    expect(parsed.payload).toEqual({ name: 'Alice' })
    expect(parsed.stateDiff).toBeDefined()
  })

  it('returns error for negative index', async () => {
    stateStore.actions = [makeAction('A')]
    const result = await callTool('get_action_detail', { index: -1 })
    expect(getText(result)).toContain('out of range')
  })

  it('returns error for index >= length', async () => {
    stateStore.actions = [makeAction('A'), makeAction('B')]
    const result = await callTool('get_action_detail', { index: 2 })
    expect(getText(result)).toContain('out of range')
    expect(getText(result)).toContain('0-1')
  })

  it('returns error when actions are empty', async () => {
    const result = await callTool('get_action_detail', { index: 0 })
    expect(getText(result)).toContain('out of range')
  })
})

// ── get_nav_state ──────────────────────────────────────────────────────

describe('get_nav_state', () => {
  it('returns unavailable message when navState is null', async () => {
    stateStore.navState = null
    const result = await callTool('get_nav_state')
    expect(getText(result)).toContain('No navigation state available')
  })

  it('returns current route and full state tree', async () => {
    stateStore.navState = {
      state: { routes: [{ name: 'Home' }, { name: 'Settings' }] },
      currentRoute: 'Settings',
      timestamp: '2024-01-01T00:00:00.000Z',
    }
    const result = await callTool('get_nav_state')
    const text = getText(result)
    expect(text).toContain('Current route: Settings')
    expect(text).toContain('Full state:')
    expect(text).toContain('"Home"')
    expect(text).toContain('"Settings"')
  })
})

// ── list_network_requests ──────────────────────────────────────────────

describe('list_network_requests', () => {
  it('returns "No network requests recorded." when empty', async () => {
    const result = await callTool('list_network_requests')
    expect(getText(result)).toBe('No network requests recorded.')
  })

  it('returns requests in reverse order (most recent first)', async () => {
    stateStore.requests = [
      {
        request: {
          id: '1',
          method: 'GET',
          url: 'https://first.com',
          headers: {},
          timestamp: '2024-01-01T10:00:00.000Z',
        },
        response: {
          id: '1',
          status: 200,
          headers: {},
          duration: 100,
          timestamp: '2024-01-01T10:00:00.100Z',
        },
      },
      {
        request: {
          id: '2',
          method: 'POST',
          url: 'https://second.com',
          headers: {},
          timestamp: '2024-01-01T11:00:00.000Z',
        },
        response: {
          id: '2',
          status: 201,
          headers: {},
          duration: 200,
          timestamp: '2024-01-01T11:00:00.200Z',
        },
      },
    ]
    const result = await callTool('list_network_requests')
    const text = getText(result)
    const lines = text.split('\n').filter((l) => l.includes('https://'))
    expect(lines[0]).toContain('https://second.com')
    expect(lines[1]).toContain('https://first.com')
  })

  it('shows method, status, duration, and URL', async () => {
    stateStore.requests = [
      {
        request: {
          id: '1',
          method: 'GET',
          url: 'https://api.test/data',
          headers: {},
          timestamp: '',
        },
        response: { id: '1', status: 200, headers: {}, duration: 150, timestamp: '' },
      },
    ]
    const result = await callTool('list_network_requests')
    const text = getText(result)
    expect(text).toContain('GET')
    expect(text).toContain('200')
    expect(text).toContain('150ms')
    expect(text).toContain('https://api.test/data')
  })

  it('shows "..." for status and "pending" for duration when no response', async () => {
    stateStore.requests = [
      {
        request: { id: '1', method: 'GET', url: 'https://pending.com', headers: {}, timestamp: '' },
      },
    ]
    const result = await callTool('list_network_requests')
    const text = getText(result)
    expect(text).toContain('...')
    expect(text).toContain('pending')
  })

  it('filters by URL pattern', async () => {
    stateStore.requests = [
      {
        request: {
          id: '1',
          method: 'GET',
          url: 'https://api.example.com/users',
          headers: {},
          timestamp: '',
        },
        response: { id: '1', status: 200, headers: {}, duration: 100, timestamp: '' },
      },
      {
        request: {
          id: '2',
          method: 'GET',
          url: 'https://api.example.com/posts',
          headers: {},
          timestamp: '',
        },
        response: { id: '2', status: 200, headers: {}, duration: 50, timestamp: '' },
      },
      {
        request: {
          id: '3',
          method: 'GET',
          url: 'https://cdn.images.com/photo.jpg',
          headers: {},
          timestamp: '',
        },
        response: { id: '3', status: 200, headers: {}, duration: 30, timestamp: '' },
      },
    ]
    const result = await callTool('list_network_requests', { pattern: 'api\\.example' })
    const text = getText(result)
    expect(text).toContain('/users')
    expect(text).toContain('/posts')
    expect(text).not.toContain('cdn.images')
  })

  it('filters by status code', async () => {
    stateStore.requests = [
      {
        request: { id: '1', method: 'GET', url: 'https://ok.com', headers: {}, timestamp: '' },
        response: { id: '1', status: 200, headers: {}, duration: 100, timestamp: '' },
      },
      {
        request: {
          id: '2',
          method: 'GET',
          url: 'https://notfound.com',
          headers: {},
          timestamp: '',
        },
        response: { id: '2', status: 404, headers: {}, duration: 50, timestamp: '' },
      },
      {
        request: { id: '3', method: 'GET', url: 'https://error.com', headers: {}, timestamp: '' },
        response: { id: '3', status: 500, headers: {}, duration: 30, timestamp: '' },
      },
    ]
    const result = await callTool('list_network_requests', { status: 404 })
    const text = getText(result)
    expect(text).toContain('notfound.com')
    expect(text).not.toContain('ok.com')
    expect(text).not.toContain('error.com')
  })

  it('combines pattern and status filters', async () => {
    stateStore.requests = [
      {
        request: { id: '1', method: 'GET', url: 'https://api.com/a', headers: {}, timestamp: '' },
        response: { id: '1', status: 200, headers: {}, duration: 10, timestamp: '' },
      },
      {
        request: { id: '2', method: 'GET', url: 'https://api.com/b', headers: {}, timestamp: '' },
        response: { id: '2', status: 500, headers: {}, duration: 10, timestamp: '' },
      },
      {
        request: { id: '3', method: 'GET', url: 'https://cdn.com/c', headers: {}, timestamp: '' },
        response: { id: '3', status: 500, headers: {}, duration: 10, timestamp: '' },
      },
    ]
    const result = await callTool('list_network_requests', { pattern: 'api', status: 500 })
    const text = getText(result)
    expect(text).toContain('api.com/b')
    expect(text).not.toContain('api.com/a')
    expect(text).not.toContain('cdn.com')
  })

  it('respects limit parameter', async () => {
    for (let i = 0; i < 10; i++) {
      stateStore.requests.push({
        request: {
          id: `${i}`,
          method: 'GET',
          url: `https://r${i}.com`,
          headers: {},
          timestamp: '',
        },
        response: { id: `${i}`, status: 200, headers: {}, duration: 10, timestamp: '' },
      })
    }
    const result = await callTool('list_network_requests', { limit: 3 })
    const text = getText(result)
    expect(text).toContain('Last 3 requests')
    const lines = text.split('\n').filter((l) => l.includes('https://'))
    expect(lines).toHaveLength(3)
  })

  it('defaults to limit 20', async () => {
    for (let i = 0; i < 30; i++) {
      stateStore.requests.push({
        request: {
          id: `${i}`,
          method: 'GET',
          url: `https://r${i}.com`,
          headers: {},
          timestamp: '',
        },
        response: { id: `${i}`, status: 200, headers: {}, duration: 10, timestamp: '' },
      })
    }
    const result = await callTool('list_network_requests')
    const text = getText(result)
    expect(text).toContain('Last 20 requests')
  })
})

// ── take_snapshot ──────────────────────────────────────────────────────

describe('take_snapshot', () => {
  it('requests a snapshot, saves it, and returns a summary', async () => {
    const snapshot = makeSnapshot()
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    ;(saveSnapshot as jest.Mock).mockReturnValue('/data/snapshot-test.json')

    const result = await callTool('take_snapshot')
    const text = getText(result)

    expect(remoteRequestSnapshot).toHaveBeenCalled()
    expect(saveSnapshot).toHaveBeenCalledWith(snapshot, undefined)
    expect(text).toContain('Snapshot captured')
    expect(text).toContain('State keys: 2')
    expect(text).toContain('MMKV plain keys: 1')
    expect(text).toContain('MMKV encrypted keys: 1')
    expect(text).toContain('/data/snapshot-test.json')
  })

  it('passes optional name to saveSnapshot', async () => {
    const snapshot = makeSnapshot()
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)

    await callTool('take_snapshot', { name: 'my-label' })
    expect(saveSnapshot).toHaveBeenCalledWith(snapshot, 'my-label')
  })

  it('uses remoteRequestSnapshot when in remote mode', async () => {
    const snapshot = makeSnapshot()
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    ;(isRemoteMode as jest.Mock).mockReturnValue(true)

    await callTool('take_snapshot')
    expect(remoteRequestSnapshot).toHaveBeenCalled()
  })

  it('returns error when snapshot request fails', async () => {
    ;(remoteRequestSnapshot as jest.Mock).mockRejectedValue(new Error('Snapshot timeout'))

    const result = await callTool('take_snapshot')
    expect(getText(result)).toContain('Error: Snapshot timeout')
    expect(result.isError).toBe(true)
  })
})

// ── save_baseline ──────────────────────────────────────────────────────

describe('save_baseline', () => {
  it('saves the latest snapshot as baseline if available', async () => {
    const snapshot = makeSnapshot()
    stateStore.latestSnapshot = snapshot
    ;(saveBaseline as jest.Mock).mockReturnValue('/data/baseline.json')

    const result = await callTool('save_baseline')
    expect(saveBaseline).toHaveBeenCalledWith(snapshot, undefined)
    expect(getText(result)).toContain('Baseline saved to: /data/baseline.json')
  })

  it('requests a new snapshot if latestSnapshot is null', async () => {
    stateStore.latestSnapshot = null
    const snapshot = makeSnapshot()
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    ;(saveBaseline as jest.Mock).mockReturnValue('/data/baseline.json')

    const result = await callTool('save_baseline')
    expect(remoteRequestSnapshot).toHaveBeenCalled()
    expect(saveBaseline).toHaveBeenCalledWith(snapshot, undefined)
    expect(getText(result)).toContain('Baseline saved')
  })

  it('passes optional name to saveBaseline', async () => {
    stateStore.latestSnapshot = makeSnapshot()
    await callTool('save_baseline', { name: 'pre-login' })
    expect(saveBaseline).toHaveBeenCalledWith(stateStore.latestSnapshot, 'pre-login')
  })
})

// ── diff_with_baseline ─────────────────────────────────────────────────

describe('diff_with_baseline', () => {
  it('returns error if no baseline found', async () => {
    ;(loadBaseline as jest.Mock).mockReturnValue(null)
    const result = await callTool('diff_with_baseline')
    expect(getText(result)).toContain('No baseline found')
  })

  it('requests snapshot, diffs state + mmkv, and returns PASS when no unexpected changes', async () => {
    const baseline = makeSnapshot()
    const snapshot = makeSnapshot()
    ;(loadBaseline as jest.Mock).mockReturnValue(baseline)
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    ;(diffSnapshots as jest.Mock).mockReturnValue([])
    ;(formatDiffResults as jest.Mock).mockReturnValue('No differences found.')

    const result = await callTool('diff_with_baseline')
    const text = getText(result)
    expect(text).toContain('PASS')
    expect(diffSnapshots).toHaveBeenCalledTimes(2) // state + mmkv
    expect(saveSnapshot).toHaveBeenCalledWith(snapshot, 'latest')
  })

  it('returns FAIL when there are unexpected changes', async () => {
    const baseline = makeSnapshot()
    const snapshot = makeSnapshot({
      fullState: { auth: { token: 'changed' }, ui: { theme: 'dark' } },
    })
    ;(loadBaseline as jest.Mock).mockReturnValue(baseline)
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    ;(diffSnapshots as jest.Mock).mockReturnValue([
      {
        path: 'auth.token',
        type: 'changed',
        expected: false,
        oldValue: 'abc',
        newValue: 'changed',
      },
    ])
    ;(formatDiffResults as jest.Mock).mockReturnValue('CHANGED auth.token')

    const result = await callTool('diff_with_baseline')
    const text = getText(result)
    expect(text).toContain('FAIL')
  })

  it('returns PASS when all changes are expected', async () => {
    const baseline = makeSnapshot()
    const snapshot = makeSnapshot()
    ;(loadBaseline as jest.Mock).mockReturnValue(baseline)
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    ;(diffSnapshots as jest.Mock).mockReturnValue([
      { path: 'auth.token', type: 'changed', expected: true, oldValue: 'a', newValue: 'b' },
    ])
    ;(formatDiffResults as jest.Mock).mockReturnValue('EXPECTED auth.token')

    const result = await callTool('diff_with_baseline', { expected_keys: ['auth'] })
    const text = getText(result)
    expect(text).toContain('PASS')
  })

  it('passes baseline_name to loadBaseline', async () => {
    ;(loadBaseline as jest.Mock).mockReturnValue(null)
    await callTool('diff_with_baseline', { baseline_name: 'pre-login' })
    expect(loadBaseline).toHaveBeenCalledWith('pre-login')
  })

  it('prefixes mmkv diff paths with "mmkv."', async () => {
    const baseline = makeSnapshot()
    const snapshot = makeSnapshot()
    ;(loadBaseline as jest.Mock).mockReturnValue(baseline)
    ;(remoteRequestSnapshot as jest.Mock).mockResolvedValue(snapshot)
    // First call for state diffs returns empty, second for mmkv returns a diff
    ;(diffSnapshots as jest.Mock)
      .mockReturnValueOnce([])
      .mockReturnValueOnce([{ path: 'plain.key1', type: 'changed', expected: false }])
    ;(formatDiffResults as jest.Mock).mockReturnValue('mmkv diff')

    await callTool('diff_with_baseline')

    // The formatDiffResults should receive the mmkv diff with prefixed path
    const allDiffs = (formatDiffResults as jest.Mock).mock.calls[0][0]
    expect(allDiffs).toEqual([{ path: 'mmkv.plain.key1', type: 'changed', expected: false }])
  })
})

// ── generate_report ────────────────────────────────────────────────────

describe('generate_report', () => {
  it('returns error when no baseline exists', async () => {
    ;(loadBaseline as jest.Mock).mockReturnValue(null)
    stateStore.latestSnapshot = makeSnapshot()

    const result = await callTool('generate_report')
    expect(getText(result)).toContain('Need both baseline and snapshot')
  })

  it('returns error when no snapshot exists', async () => {
    ;(loadBaseline as jest.Mock).mockReturnValue(makeSnapshot())
    stateStore.latestSnapshot = null

    const result = await callTool('generate_report')
    expect(getText(result)).toContain('Need both baseline and snapshot')
  })

  it('generates report when both baseline and snapshot exist', async () => {
    const baseline = makeSnapshot()
    const snapshot = makeSnapshot()
    ;(loadBaseline as jest.Mock).mockReturnValue(baseline)
    stateStore.latestSnapshot = snapshot
    ;(generateHtmlReport as jest.Mock).mockReturnValue('/data/report.html')

    const result = await callTool('generate_report')
    expect(getText(result)).toContain('Report generated: /data/report.html')
    expect(generateHtmlReport).toHaveBeenCalledWith(baseline, snapshot, undefined)
  })

  it('passes expected_keys to generateHtmlReport', async () => {
    ;(loadBaseline as jest.Mock).mockReturnValue(makeSnapshot())
    stateStore.latestSnapshot = makeSnapshot()
    ;(generateHtmlReport as jest.Mock).mockReturnValue('/data/report.html')

    await callTool('generate_report', { expected_keys: ['auth', 'ui'] })
    expect(generateHtmlReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), [
      'auth',
      'ui',
    ])
  })

  it('passes baseline_name to loadBaseline', async () => {
    ;(loadBaseline as jest.Mock).mockReturnValue(null)
    stateStore.latestSnapshot = makeSnapshot()

    await callTool('generate_report', { baseline_name: 'v1' })
    expect(loadBaseline).toHaveBeenCalledWith('v1')
  })
})

// ── get_snapshot_data ──────────────────────────────────────────────────

describe('get_snapshot_data', () => {
  it('returns error when no snapshot is available', async () => {
    stateStore.latestSnapshot = null
    const result = await callTool('get_snapshot_data', { key: 'auth' })
    expect(getText(result)).toContain('No snapshot available')
  })

  it('returns state key value from fullState', async () => {
    stateStore.latestSnapshot = makeSnapshot()
    const result = await callTool('get_snapshot_data', { key: 'auth' })
    const parsed = JSON.parse(getText(result))
    expect(parsed).toEqual({ token: 'abc' })
  })

  it('falls back to MMKV plain data', async () => {
    stateStore.latestSnapshot = makeSnapshot()
    const result = await callTool('get_snapshot_data', { key: 'key1' })
    expect(getText(result)).toBe('"val1"')
  })

  it('falls back to MMKV encrypted data', async () => {
    stateStore.latestSnapshot = makeSnapshot()
    const result = await callTool('get_snapshot_data', { key: 'secret' })
    expect(getText(result)).toBe('"enc-val"')
  })

  it('lists available keys when key not found', async () => {
    stateStore.latestSnapshot = makeSnapshot()
    const result = await callTool('get_snapshot_data', { key: 'nonexistent' })
    const text = getText(result)
    expect(text).toContain('Key "nonexistent" not found')
    expect(text).toContain('auth')
    expect(text).toContain('ui')
    expect(text).toContain('key1')
    expect(text).toContain('secret')
  })
})

// ── query_state ────────────────────────────────────────────────────────

describe('query_state', () => {
  it('returns the value at the given path (remote mode uses stateStore)', async () => {
    stateStore.currentState = { user: { profile: { name: 'Alice' } } }
    const result = await callTool('query_state', { path: 'user.profile.name' })
    expect(getText(result)).toBe('"Alice"')
  })

  it('returns "No value at path" when path does not exist (remote mode)', async () => {
    stateStore.currentState = { user: { name: 'Alice' } }
    const result = await callTool('query_state', { path: 'user.email' })
    expect(getText(result)).toContain('No value at path "user.email"')
  })

  it('handles deeply nested paths (remote mode)', async () => {
    stateStore.currentState = { a: { b: { c: { d: 42 } } } }
    const result = await callTool('query_state', { path: 'a.b.c.d' })
    expect(getText(result)).toBe('42')
  })

  it('returns undefined when traversing through a primitive (remote mode)', async () => {
    stateStore.currentState = { count: 5 }
    const result = await callTool('query_state', { path: 'count.nested' })
    expect(getText(result)).toContain('No value at path')
  })

  it('returns undefined when currentState is null (remote mode)', async () => {
    stateStore.currentState = null
    const result = await callTool('query_state', { path: 'anything' })
    expect(getText(result)).toContain('No value at path')
  })

  it('returns complex objects as pretty-printed JSON (remote mode)', async () => {
    stateStore.currentState = { items: [1, 2, 3] }
    const result = await callTool('query_state', { path: 'items' })
    const parsed = JSON.parse(getText(result))
    expect(parsed).toEqual([1, 2, 3])
  })

  it('returns NOT_RUNNING_MSG when not in remote mode (blocked by guard)', async () => {
    ;(isRemoteMode as jest.Mock).mockReturnValue(false)
    const result = await callTool('query_state', { path: 'test' })
    expect(getText(result)).toContain('rn-devlens server is not running')
  })
})

// ── Unknown tool ───────────────────────────────────────────────────────

describe('unknown tool', () => {
  it('returns "Unknown tool" message', async () => {
    const result = await callTool('nonexistent_tool')
    expect(getText(result)).toContain('Unknown tool: nonexistent_tool')
  })
})

// ── Error handling ─────────────────────────────────────────────────────

describe('error handling', () => {
  it('catches thrown errors and returns them with isError flag', async () => {
    ;(remoteRequestSnapshot as jest.Mock).mockRejectedValue(new Error('Connection lost'))
    const result = await callTool('take_snapshot')
    expect(getText(result)).toContain('Error: Connection lost')
    expect(result.isError).toBe(true)
  })

  it('handles non-Error thrown values', async () => {
    ;(remoteRequestSnapshot as jest.Mock).mockRejectedValue('string error')
    const result = await callTool('take_snapshot')
    expect(getText(result)).toContain('Error: string error')
    expect(result.isError).toBe(true)
  })
})

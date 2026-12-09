import type { ConsolePayload } from 'rn-devlens-shared'
import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'
import { tryRegex } from '../utils.js'

export const getMetroLogs: ToolDefinition = {
  name: 'get_metro_logs',
  description: 'Get recent console logs from the running app',
  inputSchema: {
    type: 'object',
    properties: {
      level: { type: 'string', enum: ['log', 'warn', 'error', 'info', 'debug'] },
      pattern: { type: 'string', description: 'Regex pattern to filter messages' },
      limit: { type: 'number', description: 'Max number of events (1-500)' },
      since: { type: 'string', description: 'ISO timestamp — only events after this time' },
    },
  },
  async handler(args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    let entries: ConsolePayload[] = [...stateStore.consoleEntries]
    if (args.level) {
      entries = entries.filter((e) => e.level === args.level)
    }
    if (args.pattern) {
      const result = tryRegex(args.pattern as string)
      if ('error' in result)
        return { content: [{ type: 'text', text: result.error }], isError: true }
      const regex = result
      entries = entries.filter((e) => {
        const text = e.args
          .map((a: unknown) => (typeof a === 'string' ? a : JSON.stringify(a)))
          .join(' ')
        return regex.test(text)
      })
    }
    if (args.since) {
      entries = entries.filter((e) => e.timestamp >= (args.since as string))
    }
    const limit = (args.limit as number) ?? 50
    entries = entries.slice(-limit)
    const lines = entries.map((e) => {
      const time = new Date(e.timestamp).toLocaleTimeString()
      const text = e.args
        .map((a: unknown) => (typeof a === 'string' ? a : JSON.stringify(a)))
        .join(' ')
      return `[${time}] ${e.level.toUpperCase()}: ${text}`
    })
    return {
      content: [
        {
          type: 'text',
          text: lines.length > 0 ? lines.join('\n') : 'No console entries found.',
        },
      ],
    }
  },
}

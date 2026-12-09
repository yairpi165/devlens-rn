import type { ConsolePayload } from 'rn-devlens-shared'
import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const getMetroErrors: ToolDefinition = {
  name: 'get_metro_errors',
  description: 'List all console errors from the running app',
  inputSchema: { type: 'object', properties: {} },
  async handler(_args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    const errors = stateStore.consoleEntries.filter((e: ConsolePayload) => e.level === 'error')
    const lines = errors.map((e: ConsolePayload) => {
      const time = new Date(e.timestamp).toLocaleTimeString()
      const text = e.args
        .map((a: unknown) => (typeof a === 'string' ? a : JSON.stringify(a)))
        .join(' ')
      return `[${time}] ${text}`
    })
    return {
      content: [
        {
          type: 'text',
          text: lines.length > 0 ? lines.join('\n') : 'No errors in current session.',
        },
      ],
    }
  },
}

import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'
import { tryRegex } from '../utils.js'

export const listRecentActions: ToolDefinition = {
  name: 'list_recent_actions',
  description: 'List the most recent Redux actions dispatched in the app',
  inputSchema: {
    type: 'object',
    properties: {
      limit: { type: 'number', description: 'Number of actions to return (default 20)' },
      pattern: { type: 'string', description: 'Regex pattern to filter by action type' },
    },
  },
  async handler(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const limit = (args.limit as number) ?? 20
    const reversed = [...stateStore.actions].reverse()
    let indexed = reversed.map((a, globalIndex) => ({ ...a, globalIndex }))
    if (args.pattern) {
      const result = tryRegex(args.pattern as string)
      if ('error' in result)
        return { content: [{ type: 'text', text: result.error }], isError: true }
      const regex = result
      indexed = indexed.filter((a) => regex.test(a.type))
    }
    indexed = indexed.slice(0, limit)
    const lines = indexed.map((a) => {
      const time = new Date(a.timestamp).toLocaleTimeString()
      return `[${a.globalIndex}] ${time} ${a.type}`
    })
    return {
      content: [
        {
          type: 'text',
          text:
            lines.length > 0
              ? `Last ${lines.length} actions:\n${lines.join('\n')}`
              : `No actions recorded. App connected: ${context.isAppConnected()}`,
        },
      ],
    }
  },
}

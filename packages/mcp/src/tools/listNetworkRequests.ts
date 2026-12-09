import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'
import { tryRegex } from '../utils.js'

export const listNetworkRequests: ToolDefinition = {
  name: 'list_network_requests',
  description: 'List recent HTTP requests with status, URL, and timing',
  inputSchema: {
    type: 'object',
    properties: {
      limit: { type: 'number', description: 'Number of requests to return (default 20)' },
      pattern: { type: 'string', description: 'Regex pattern to filter by URL' },
      status: { type: 'number', description: 'Filter by HTTP status code' },
    },
  },
  async handler(args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    const limit = (args.limit as number) ?? 20
    let entries = [...stateStore.requests].reverse()
    if (args.pattern) {
      const result = tryRegex(args.pattern as string)
      if ('error' in result)
        return { content: [{ type: 'text', text: result.error }], isError: true }
      const regex = result
      entries = entries.filter((e) => regex.test(e.request.url))
    }
    if (args.status) {
      entries = entries.filter((e) => e.response?.status === args.status)
    }
    entries = entries.slice(0, limit)
    const lines = entries.map((e) => {
      const status = e.response?.status ?? '...'
      const duration = e.response?.duration ? `${e.response.duration}ms` : 'pending'
      return `${e.request.method} ${status} ${duration} ${e.request.url}`
    })
    return {
      content: [
        {
          type: 'text',
          text:
            lines.length > 0
              ? `Last ${lines.length} requests:\n${lines.join('\n')}`
              : 'No network requests recorded.',
        },
      ],
    }
  },
}

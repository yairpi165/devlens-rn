import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'
import { tryRegex } from '../utils.js'

export const listAnalyticsEvents: ToolDefinition = {
  name: 'list_analytics_events',
  description: 'List the most recent analytics events fired by the app',
  inputSchema: {
    type: 'object',
    properties: {
      limit: { type: 'number', description: 'Number of events to return (default 20)' },
      pattern: { type: 'string', description: 'Regex pattern to filter by event name' },
    },
  },
  async handler(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const limit = typeof args.limit === 'number' && args.limit > 0 ? args.limit : 20
    let events = [...stateStore.analyticsEvents].reverse()
    if (args.pattern) {
      const result = tryRegex(args.pattern as string)
      if ('error' in result)
        return { content: [{ type: 'text', text: result.error }], isError: true }
      const regex = result
      events = events.filter((e) => regex.test(e.name))
    }
    events = events.slice(0, limit)
    const lines = events.map((e) => {
      const parsed = new Date(e.timestamp)
      const time = Number.isNaN(parsed.getTime()) ? e.timestamp : parsed.toLocaleTimeString()
      const props = e.props ? ` ${JSON.stringify(e.props)}` : ''
      return `${time} ${e.name}${props}`
    })
    const emptyMessage = args.pattern
      ? `No analytics events match pattern "${args.pattern as string}".`
      : `No analytics events recorded. App connected: ${context.isAppConnected()}`

    return {
      content: [
        {
          type: 'text',
          text:
            lines.length > 0
              ? `Last ${lines.length} analytics events:\n${lines.join('\n')}`
              : emptyMessage,
        },
      ],
    }
  },
}

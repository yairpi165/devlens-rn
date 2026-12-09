import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const queryState: ToolDefinition = {
  name: 'query_state',
  description:
    'Query the live Redux state at a specific path (e.g., "persisted.user.email") without taking a full snapshot',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Dot-separated state path' },
    },
    required: ['path'],
  },
  async handler(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const value = await context.queryState(args.path as string)
    return {
      content: [
        {
          type: 'text',
          text:
            value !== undefined
              ? JSON.stringify(value, null, 2)
              : `No value at path "${args.path}"`,
        },
      ],
    }
  },
}

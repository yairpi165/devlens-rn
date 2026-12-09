import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const getActionDetail: ToolDefinition = {
  name: 'get_action_detail',
  description: 'Get the full payload and state diff for a specific Redux action by index',
  inputSchema: {
    type: 'object',
    properties: {
      index: { type: 'number', description: 'Action index (0 = most recent)' },
    },
    required: ['index'],
  },
  async handler(args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    const idx = args.index as number
    const reversed = [...stateStore.actions].reverse()
    if (idx < 0 || idx >= reversed.length) {
      return {
        content: [
          {
            type: 'text',
            text: `Action index ${idx} out of range (0-${reversed.length - 1})`,
          },
        ],
      }
    }
    const action = reversed[idx]
    return {
      content: [{ type: 'text', text: JSON.stringify(action, null, 2) }],
    }
  },
}

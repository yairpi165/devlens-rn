import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const getNavState: ToolDefinition = {
  name: 'get_nav_state',
  description: 'Get the current React Navigation state tree and active route',
  inputSchema: { type: 'object', properties: {} },
  async handler(_args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    if (!stateStore.navState) {
      return {
        content: [
          {
            type: 'text',
            text: 'No navigation state available. App may not be connected or navigation not tracked.',
          },
        ],
      }
    }
    return {
      content: [
        {
          type: 'text',
          text: `Current route: ${stateStore.navState.currentRoute}\n\nFull state:\n${JSON.stringify(stateStore.navState.state, null, 2)}`,
        },
      ],
    }
  },
}

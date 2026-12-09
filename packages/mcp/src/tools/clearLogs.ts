import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const clearLogs: ToolDefinition = {
  name: 'clear_logs',
  description: 'Clear all console entries from the session buffer',
  inputSchema: { type: 'object', properties: {} },
  async handler(_args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    stateStore.clearConsole()
    return { content: [{ type: 'text', text: 'Console entries cleared.' }] }
  },
}

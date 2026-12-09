import type { ConsolePayload } from 'rn-devlens-shared'
import { stateStore } from 'rn-devlens-shared'

import { MAX_STATUS_TEXT_LENGTH, NOT_RUNNING_MSG } from '../constants.js'
import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'
import { isRemoteMode } from '../ws/remoteClient.js'

export const getMetroStatus: ToolDefinition = {
  name: 'get_metro_status',
  description: 'Check app connection status and console entry counts',
  inputSchema: { type: 'object', properties: {} },
  async handler(_args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    if (!isRemoteMode()) {
      return { content: [{ type: 'text', text: NOT_RUNNING_MSG }] }
    }
    const consoleCount = stateStore.consoleEntries.length
    const errorCount = stateStore.consoleEntries.filter(
      (e: ConsolePayload) => e.level === 'error',
    ).length
    const appUp = context.isAppConnected()
    const lastEntry = consoleCount > 0 ? stateStore.consoleEntries[consoleCount - 1] : null
    return {
      content: [
        {
          type: 'text',
          text: [
            `App connected: ${appUp ? 'YES' : 'NO'}`,
            `Console entries: ${consoleCount}`,
            `Errors: ${errorCount}`,
            lastEntry
              ? `Last entry: [${lastEntry.level}] ${lastEntry.args
                  .map((a: unknown) => (typeof a === 'string' ? a : JSON.stringify(a)))
                  .join(' ')
                  .slice(0, MAX_STATUS_TEXT_LENGTH)}`
              : '',
          ]
            .filter(Boolean)
            .join('\n'),
        },
      ],
    }
  },
}

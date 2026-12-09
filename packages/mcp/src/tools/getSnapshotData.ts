import { stateStore } from 'rn-devlens-shared'

import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const getSnapshotData: ToolDefinition = {
  name: 'get_snapshot_data',
  description: 'Get the value of a specific key from the latest snapshot',
  inputSchema: {
    type: 'object',
    properties: {
      key: {
        type: 'string',
        description: 'State key to inspect (e.g., "stress", "persist:user")',
      },
    },
    required: ['key'],
  },
  async handler(args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    const snapshot = stateStore.latestSnapshot
    if (!snapshot) {
      return {
        content: [{ type: 'text', text: 'No snapshot available. Use take_snapshot first.' }],
      }
    }
    const key = args.key as string
    let value = snapshot.fullState[key]
    if (value === undefined) {
      value = snapshot.mmkv.plain.data[key] ?? snapshot.mmkv.encrypted.data[key]
    }
    if (value === undefined) {
      const allKeys = [
        ...snapshot.stateKeys,
        ...snapshot.mmkv.plain.keys,
        ...snapshot.mmkv.encrypted.keys,
      ]
      return {
        content: [
          {
            type: 'text',
            text: `Key "${key}" not found.\nAvailable keys:\n${allKeys.join('\n')}`,
          },
        ],
      }
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    }
  },
}

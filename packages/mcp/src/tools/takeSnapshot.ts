import { saveSnapshot } from '../store/snapshots.js'
import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const takeSnapshot: ToolDefinition = {
  name: 'take_snapshot',
  description: 'Capture current Redux store state + MMKV storage from the running app',
  inputSchema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Optional label for the snapshot file' },
    },
  },
  async handler(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const snapshot = await context.requestSnapshot()
    const path = saveSnapshot(snapshot, args.name as string | undefined)
    return {
      content: [
        {
          type: 'text',
          text: `Snapshot captured.\nState keys: ${snapshot.stateKeys.length}\nMMKV plain keys: ${snapshot.mmkv.plain.keys.length}\nMMKV encrypted keys: ${snapshot.mmkv.encrypted.keys.length}\nSaved to: ${path}`,
        },
      ],
    }
  },
}

import { stateStore } from 'rn-devlens-shared'

import { saveBaseline as saveBaselineToFile } from '../store/snapshots.js'
import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const saveBaseline: ToolDefinition = {
  name: 'save_baseline',
  description: 'Save the latest snapshot as a baseline for future diffs',
  inputSchema: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Optional baseline name' },
    },
  },
  async handler(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const snapshot = stateStore.latestSnapshot ?? (await context.requestSnapshot())
    const path = saveBaselineToFile(snapshot, args.name as string | undefined)
    return {
      content: [{ type: 'text', text: `Baseline saved to: ${path}` }],
    }
  },
}

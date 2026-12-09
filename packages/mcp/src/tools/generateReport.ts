import { stateStore } from 'rn-devlens-shared'

import { generateHtmlReport } from '../report/index.js'
import { loadBaseline, loadSnapshot } from '../store/snapshots.js'
import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const generateReport: ToolDefinition = {
  name: 'generate_report',
  description:
    'Generate an HTML report comparing baseline and snapshot, and open it in the browser',
  inputSchema: {
    type: 'object',
    properties: {
      baseline_name: { type: 'string' },
      snapshot_name: { type: 'string' },
      expected_keys: { type: 'array', items: { type: 'string' } },
    },
  },
  async handler(args: Record<string, unknown>, _context: ToolContext): Promise<ToolResult> {
    const baseline = loadBaseline(args.baseline_name as string | undefined)
    const snapshot = args.snapshot_name
      ? loadSnapshot(args.snapshot_name as string)
      : stateStore.latestSnapshot
    if (!baseline || !snapshot) {
      return {
        content: [
          {
            type: 'text',
            text: 'Need both baseline and snapshot. Take a snapshot and save a baseline first.',
          },
        ],
      }
    }
    const reportPath = generateHtmlReport(
      baseline,
      snapshot,
      args.expected_keys as string[] | undefined,
    )
    return { content: [{ type: 'text', text: `Report generated: ${reportPath}` }] }
  },
}

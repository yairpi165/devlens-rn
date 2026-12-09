import { diffSnapshots, formatDiffResults } from '../store/diff.js'
import { loadBaseline, saveSnapshot } from '../store/snapshots.js'
import type { ToolContext, ToolDefinition, ToolResult } from '../types.js'

export const diffWithBaseline: ToolDefinition = {
  name: 'diff_with_baseline',
  description: 'Take a new snapshot and diff it against the saved baseline',
  inputSchema: {
    type: 'object',
    properties: {
      expected_keys: {
        type: 'array',
        items: { type: 'string' },
        description: 'State keys where changes are expected (marked as EXPECTED in output)',
      },
      baseline_name: {
        type: 'string',
        description: 'Optional baseline name to compare against',
      },
    },
  },
  async handler(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult> {
    const baseline = loadBaseline(args.baseline_name as string | undefined)
    if (!baseline) {
      return {
        content: [{ type: 'text', text: 'No baseline found. Use save_baseline first.' }],
      }
    }
    const snapshot = await context.requestSnapshot()
    saveSnapshot(snapshot, 'latest')
    const diffs = diffSnapshots(
      baseline.fullState,
      snapshot.fullState,
      args.expected_keys as string[] | undefined,
    )
    const mmkvDiffs = diffSnapshots(
      baseline.mmkv,
      snapshot.mmkv,
      args.expected_keys as string[] | undefined,
    )
    const allDiffs = [...diffs, ...mmkvDiffs.map((d) => ({ ...d, path: `mmkv.${d.path}` }))]
    const formatted = formatDiffResults(allDiffs)
    const pass = allDiffs.filter((d) => !d.expected).length === 0
    return {
      content: [{ type: 'text', text: `${pass ? 'PASS' : 'FAIL'}\n${formatted}` }],
    }
  },
}

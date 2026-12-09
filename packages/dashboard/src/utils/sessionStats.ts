import type { Action, NetworkEntry, SessionStats, SessionStatsInput } from '../types'

const TOP_ACTION_TYPES_LIMIT = 5

function rankActionTypes(actions: Action[]): Array<{ type: string; count: number }> {
  const counts = new Map<string, number>()
  for (const a of actions) counts.set(a.type, (counts.get(a.type) ?? 0) + 1)
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_ACTION_TYPES_LIMIT)
}

function averageDuration(networkEntries: NetworkEntry[]): number {
  let sum = 0
  let count = 0
  for (const e of networkEntries) {
    const d = e.response?.duration
    if (typeof d === 'number') {
      sum += d
      count += 1
    }
  }
  return count === 0 ? 0 : Math.round(sum / count)
}

/**
 * Pure summary of the current debug session, computed from data already in the store.
 */
export function computeSessionStats(input: SessionStatsInput): SessionStats {
  return {
    actionCount: input.actions.length,
    topActionTypes: rankActionTypes(input.actions),
    networkCount: input.networkEntries.length,
    errorResponseCount: input.networkEntries.filter((e) => (e.response?.status ?? 0) >= 400).length,
    avgResponseMs: averageDuration(input.networkEntries),
    consoleErrorCount: input.consoleEntries.filter((e) => e.level === 'error').length,
    analyticsEventCount: input.analyticsEvents.length,
    stateKeyCount: input.currentState ? Object.keys(input.currentState).length : 0,
  }
}

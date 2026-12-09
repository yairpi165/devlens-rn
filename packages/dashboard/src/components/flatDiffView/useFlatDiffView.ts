import { useMemo } from 'react'

import type { StateDiff } from '../../types'

import type { FlatDiffEntry } from './types'
import { flattenStateDiff } from './utils'

type UseFlatDiffViewParams = {
  stateDiff: StateDiff
  search?: string
}

/**
 *
 */
export function useFlatDiffView({ stateDiff, search }: UseFlatDiffViewParams): {
  filtered: FlatDiffEntry[]
} {
  const entries = useMemo(() => flattenStateDiff(stateDiff), [stateDiff])

  const filtered = useMemo(() => {
    if (!search) return entries
    const term = search.toLowerCase()
    return entries.filter((e) => {
      if (e.path.toLowerCase().includes(term)) return true
      const oldStr = e.oldValue !== undefined ? JSON.stringify(e.oldValue).toLowerCase() : ''
      const newStr = e.newValue !== undefined ? JSON.stringify(e.newValue).toLowerCase() : ''
      return oldStr.includes(term) || newStr.includes(term)
    })
  }, [entries, search])

  return { filtered }
}

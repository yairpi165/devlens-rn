import { useMemo } from 'react'

import type { ObjectDiffProps } from './types'
import { useCollapsible } from './useDiffTree'
import { computeObjectEntries } from './utils'

/**
 *
 */
export const useObjectDiff = ({ before, after, depth, hideUnchanged }: ObjectDiffProps) => {
  const entries = useMemo(() => computeObjectEntries(before, after), [before, after])
  const visibleEntries = useMemo(
    () => (hideUnchanged ? entries.filter((e) => e.kind !== 'unchanged') : entries),
    [entries, hideUnchanged],
  )
  const hiddenCount = entries.length - visibleEntries.length
  const allKeys = entries.length

  const { expanded, handleToggle } = useCollapsible(depth < 2)

  const rootSx = useMemo(() => ({ ml: depth > 0 ? 1.5 : 0 }), [depth])
  const chevronSx = useMemo(
    () => ({
      fontSize: 14,
      color: 'text.secondary',
      transition: 'transform 0.15s',
      transform: expanded ? 'rotate(90deg)' : 'none',
    }),
    [expanded],
  )

  return {
    entries,
    visibleEntries,
    hiddenCount,
    allKeys,
    expanded,
    handleToggle,
    rootSx,
    chevronSx,
  }
}

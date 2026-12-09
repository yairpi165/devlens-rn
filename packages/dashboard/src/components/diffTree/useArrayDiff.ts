import { useMemo } from 'react'

import type { ArrayDiffProps } from './types'
import { useCollapsible } from './useDiffTree'
import { computeArrayEntries } from './utils'

/**
 *
 */
export const useArrayDiff = ({ before, after, depth, hideUnchanged }: ArrayDiffProps) => {
  const entries = useMemo(() => computeArrayEntries(before, after), [before, after])
  const visibleEntries = useMemo(
    () => (hideUnchanged ? entries.filter((e) => e.kind !== 'unchanged') : entries),
    [entries, hideUnchanged],
  )
  const hiddenCount = entries.length - visibleEntries.length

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

  return { entries, visibleEntries, hiddenCount, expanded, handleToggle, rootSx, chevronSx }
}

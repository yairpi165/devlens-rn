import { useMemo } from 'react'

import type { DiffNodeProps } from './types'
import { diffBg, diffLabel, diffPrefix } from './utils'

/**
 *
 */
export const useDiffNode = ({ kind }: DiffNodeProps) => {
  const prefix = diffPrefix[kind]
  const bg = diffBg[kind]
  const label = diffLabel[kind]

  const addedRootSx = useMemo(() => ({ bgcolor: bg, borderRadius: 0.5, py: 0.25 }), [bg])
  const removedRootSx = useMemo(
    () => ({ bgcolor: bg, borderRadius: 0.5, py: 0.25, opacity: 0.7 }),
    [bg],
  )
  const modifiedRootSx = useMemo(() => ({ bgcolor: bg, borderRadius: 0.5 }), [bg])

  return { prefix, bg, label, addedRootSx, removedRootSx, modifiedRootSx }
}

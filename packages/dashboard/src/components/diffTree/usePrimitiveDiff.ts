import { useMemo } from 'react'

import type { PrimitiveDiffProps } from './types'
import { formatValue, monoStyle } from './utils'

/**
 *
 */
export const usePrimitiveDiff = ({ before, after }: PrimitiveDiffProps) => {
  const bVal = formatValue(before)
  const aVal = formatValue(after)

  const beforeValueSx = useMemo(
    () => ({ ...monoStyle, textDecoration: 'line-through', opacity: 0.7, color: bVal.color }),
    [bVal.color],
  )
  const afterValueSx = useMemo(
    () => ({ ...monoStyle, fontWeight: 600, color: aVal.color }),
    [aVal.color],
  )

  return { bVal, aVal, beforeValueSx, afterValueSx }
}

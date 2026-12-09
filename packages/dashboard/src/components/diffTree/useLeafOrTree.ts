import { useMemo } from 'react'

import type { LeafOrTreeProps } from './types'
import { formatValue, isPrimitive, monoStyle } from './utils'

/**
 *
 */
export const useLeafOrTree = ({ prefix, value }: Pick<LeafOrTreeProps, 'prefix' | 'value'>) => {
  const prefixSx = useMemo(
    () =>
      prefix ? { ...monoStyle, fontWeight: 700, flexShrink: 0, color: prefix.color } : undefined,
    [prefix],
  )
  const treePrefixSx = useMemo(
    () =>
      prefix
        ? { ...monoStyle, fontWeight: 700, mt: 0.25, flexShrink: 0, color: prefix.color }
        : undefined,
    [prefix],
  )

  const valueSx = useMemo(() => {
    if (!isPrimitive(value)) return undefined
    const formatted = formatValue(value)
    return { ...monoStyle, wordBreak: 'break-all', color: formatted.color }
  }, [value])

  return { prefixSx, treePrefixSx, valueSx }
}

import { useMemo } from 'react'

import { monoStyle } from './constants'
import type { HighlightTextProps } from './types'

/**
 *
 */
export const useHighlightText = ({ color }: Pick<HighlightTextProps, 'color'>) => {
  const textSx = useMemo(() => ({ ...monoStyle, color }), [color])

  return { textSx }
}

import { useCallback, useMemo } from 'react'

import { MONO_FONT } from '../../constants'

import type { ActionItemProps } from './types'

/**
 *
 */
export const useActionItemList = ({ action, index, isSelected, onSelect }: ActionItemProps) => {
  const time = useMemo(
    () => new Date(action.timestamp).toLocaleTimeString('en-US', { hour12: false }),
    [action.timestamp],
  )
  const handleClick = useCallback(() => onSelect(index), [onSelect, index])

  const bodyStyle = useMemo(
    () => ({
      fontFamily: MONO_FONT,
      color: isSelected ? 'primary.light' : 'text.primary',
    }),
    [isSelected],
  )

  return {
    bodyStyle,
    time,
    handleClick,
  }
}

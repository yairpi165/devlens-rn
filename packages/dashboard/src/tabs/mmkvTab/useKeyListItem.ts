import { useCallback } from 'react'

import type { KeyListItemProps } from './types'

/**
 *
 */
export const useKeyListItem = ({
  keyName,
  onSelect,
}: Pick<KeyListItemProps, 'keyName' | 'onSelect'>) => {
  const handleClick = useCallback(() => onSelect(keyName), [onSelect, keyName])

  return { handleClick }
}

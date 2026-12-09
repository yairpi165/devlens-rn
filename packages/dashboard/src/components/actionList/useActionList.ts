import { useMemo } from 'react'

import type { ActionListProps } from './types'

/**
 *
 */
export const useActionList = ({
  actions,
}: Omit<ActionListProps, 'onSelect' | 'isFiltered' | 'selectedIndex'>) => {
  const enrichedItems = useMemo(() => {
    return [...actions].reverse().map((action, reverseIndex) => {
      const index = actions.length - 1 - reverseIndex

      return {
        action,
        index,
        key: `${action.timestamp}-${index}`,
      }
    })
  }, [actions])

  return {
    enrichedItems,
  }
}

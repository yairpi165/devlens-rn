import { useCallback, useState } from 'react'

import type { NavTreeNodeProps } from './types'

/**
 *
 */
export const useNavTreeNode = ({ state }: NavTreeNodeProps) => {
  const [expanded, setExpanded] = useState(true)
  const type = state.type ?? 'unknown'
  const activeIndex = state.index ?? 0
  const routes = state.routes ?? []

  const toggleExpanded = useCallback(() => setExpanded((prev) => !prev), [])
  const routeCount = `${routes.length} route${routes.length !== 1 ? 's' : ''}`

  return { expanded, type, activeIndex, routes, toggleExpanded, routeCount }
}

import { useCallback, useMemo, useState } from 'react'

import { chevronBaseSx } from './constants'
import type { JsonTreeProps, UseJsonTreeResult } from './types'
import { deepMatch } from './utils'

/**
 *
 */
export const useJsonTree = ({
  data,
  depth = 0,
  label,
  search,
  focus,
  expandPaths,
  _pathPrefix = '',
}: JsonTreeProps): UseJsonTreeResult => {
  const term = (search ?? focus ?? '').toLowerCase()
  const isFocusMode = !search && !!focus
  const currentPath = label ? (_pathPrefix ? `${_pathPrefix}.${label}` : label) : _pathPrefix

  const hasMatch = useMemo(() => {
    if (!term) return true
    const labelMatch = label ? label.toLowerCase().includes(term) : false
    return labelMatch || deepMatch(data, term, depth)
  }, [data, term, label, depth])

  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null)

  const autoExpand = useMemo(() => {
    if (expandPaths) {
      if (!currentPath) return expandPaths.size > 0
      return Array.from(expandPaths).some(
        (p) => p === currentPath || p.startsWith(currentPath + '.'),
      )
    }
    if (term) return isFocusMode ? true : hasMatch
    return depth < 2
  }, [expandPaths, currentPath, term, isFocusMode, hasMatch, depth])

  const focusDefault = isFocusMode && !hasMatch ? false : autoExpand
  const expanded =
    manualExpanded ?? (expandPaths ? autoExpand : isFocusMode ? focusDefault : autoExpand)

  // Reset manual override when search/focus/expandPaths changes
  const [prevTerm, setPrevTerm] = useState(term)
  const [prevExpandPaths, setPrevExpandPaths] = useState(expandPaths)
  if (term !== prevTerm || expandPaths !== prevExpandPaths) {
    setPrevTerm(term)
    setPrevExpandPaths(expandPaths)
    setManualExpanded(null)
  }

  const handleToggle = useCallback(() => setManualExpanded(!expanded), [expanded])

  const chevronSx = useMemo(
    () => ({
      ...chevronBaseSx,
      transform: expanded ? 'rotate(90deg)' : 'none',
    }),
    [expanded],
  )

  return { term, isFocusMode, currentPath, hasMatch, expanded, handleToggle, chevronSx }
}

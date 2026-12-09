import { type SyntheticEvent, useCallback, useMemo, useState } from 'react'

import { useDevToolsStore } from '../../store'
import type { Action } from '../../types'
import { hasRealChanges } from '../../utils/diffUtils'

function hasStateChanges(action: Action): boolean {
  if (!action.stateDiff) return false
  return hasRealChanges(action.stateDiff)
}

/**
 *
 */
export function useStateTab() {
  const actions = useDevToolsStore((s) => s.actions)
  const currentState = useDevToolsStore((s) => s.currentState)

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [filter, setFilterRaw] = useState('')
  const [hideNoChanges, setHideNoChanges] = useState(true)
  const [rightPanel, setRightPanel] = useState(0) // 0 = action detail, 1 = state tree
  const [stateSearch, setStateSearch] = useState('')

  const filteredActions = useMemo(() => {
    let result = actions
    if (hideNoChanges) {
      result = result.filter(hasStateChanges)
    }
    if (filter) {
      const term = filter.toLowerCase()
      result = result.filter((a) => a.type.toLowerCase().includes(term))
    }
    return result
  }, [actions, filter, hideNoChanges])

  const selectedAction = useMemo(
    () => (selectedIndex !== null ? (filteredActions[selectedIndex] ?? null) : null),
    [filteredActions, selectedIndex],
  )

  const setFilter = useCallback(
    (value: string) => {
      setFilterRaw(value)
      setSelectedIndex(null)
    },
    [setFilterRaw, setSelectedIndex],
  )

  const toggleHideNoChanges = useCallback(() => {
    setHideNoChanges((prev) => !prev)
    setSelectedIndex(null)
  }, [setHideNoChanges, setSelectedIndex])
  const handleTabChange = useCallback(
    (_: SyntheticEvent, v: number) => setRightPanel(v),
    [setRightPanel],
  )

  const actionCountLabel = `${filteredActions.length} actions`
  const isFiltered = !!filter
  const stateKeysLabel = currentState
    ? `Current Redux State (${Object.keys(currentState).length} keys)`
    : ''
  const stateSearchValue = stateSearch || undefined

  return {
    actions,
    currentState,
    selectedIndex,
    setSelectedIndex,
    filter,
    setFilter,
    hideNoChanges,
    rightPanel,
    stateSearch,
    setStateSearch,
    filteredActions,
    selectedAction,
    toggleHideNoChanges,
    handleTabChange,
    actionCountLabel,
    isFiltered,
    stateKeysLabel,
    stateSearchValue,
  }
}

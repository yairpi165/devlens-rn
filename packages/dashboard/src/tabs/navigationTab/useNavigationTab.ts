import { useCallback, useMemo, useState } from 'react'

import { useDevToolsStore } from '../../store'

/**
 *
 */
export function useNavigationTab() {
  const navState = useDevToolsStore((s) => s.navState)
  const navHistory = useDevToolsStore((s) => s.navHistory)

  const [rawPanelOpen, setRawPanelOpen] = useState(false)
  const [rawPanelPinned, setRawPanelPinned] = useState(false)
  const [transitionsOpen, setTransitionsOpen] = useState(true)
  const [routeStackOpen, setRouteStackOpen] = useState(true)
  const [rawSearch, setRawSearch] = useState<string | undefined>(undefined)

  const handleRouteClick = useCallback((routeName: string) => {
    setRawPanelOpen(true)
    setRawSearch(routeName)
  }, [])

  const toggleTransitionsOpen = useCallback(() => {
    setTransitionsOpen((prev) => !prev)
  }, [])

  const toggleRouteStackOpen = useCallback(() => {
    setRouteStackOpen((prev) => !prev)
  }, [])

  const toggleRawPanel = useCallback(() => {
    setRawPanelOpen((prev) => !prev)
    setRawSearch(undefined)
  }, [])

  const toggleRawPanelPinned = useCallback(() => {
    setRawPanelPinned((prev) => !prev)
  }, [])

  const clearRawSearch = useCallback(() => {
    setRawSearch(undefined)
  }, [])

  const reversedHistory = useMemo(() => [...navHistory].reverse(), [navHistory])

  return {
    navState,
    navHistory,
    rawPanelOpen,
    rawPanelPinned,
    transitionsOpen,
    routeStackOpen,
    rawSearch,
    handleRouteClick,
    toggleTransitionsOpen,
    toggleRouteStackOpen,
    toggleRawPanel,
    toggleRawPanelPinned,
    clearRawSearch,
    reversedHistory,
  }
}

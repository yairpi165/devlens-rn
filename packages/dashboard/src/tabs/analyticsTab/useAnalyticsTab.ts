import { useEffect, useMemo, useRef, useState } from 'react'

import { useDevToolsStore } from '../../store'
import { computeSessionStats } from '../../utils/sessionStats'

import type { AnalyticsTabModel } from './types'
import { filterAnalyticsEvents } from './utils'

/**
 *
 */
export function useAnalyticsTab(): AnalyticsTabModel {
  const analyticsEvents = useDevToolsStore((s) => s.analyticsEvents)
  const actions = useDevToolsStore((s) => s.actions)
  const networkEntries = useDevToolsStore((s) => s.networkEntries)
  const consoleEntries = useDevToolsStore((s) => s.consoleEntries)
  const currentState = useDevToolsStore((s) => s.currentState)

  const [filter, setFilter] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const prevFilteredLen = useRef(0)

  const filtered = useMemo(
    () => filterAnalyticsEvents(analyticsEvents, filter),
    [analyticsEvents, filter],
  )

  // Autoscroll only when the visible list grows (a new matching event arrived),
  // not when the user narrows the filter or a filtered-out event comes in.
  useEffect(() => {
    if (filtered.length > prevFilteredLen.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
    prevFilteredLen.current = filtered.length
  }, [filtered.length])

  const stats = useMemo(
    () =>
      computeSessionStats({
        actions,
        networkEntries,
        consoleEntries,
        analyticsEvents,
        currentState,
      }),
    [actions, networkEntries, consoleEntries, analyticsEvents, currentState],
  )

  return { filter, setFilter, filtered, stats, bottomRef }
}

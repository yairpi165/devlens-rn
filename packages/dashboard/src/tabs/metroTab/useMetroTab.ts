import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { SelectChangeEvent } from '@mui/material/Select'

import { useDevToolsStore } from '../../store'

import { stripAnsi } from './utils'

/**
 *
 */
export function useMetroTab() {
  const entries = useDevToolsStore((s) => s.consoleEntries)
  const clearConsole = useDevToolsStore((s) => s.clearConsole)

  const [filter, setFilter] = useState('')
  const [levelFilter, setLevelFilter] = useState<string>('all')
  const [autoScroll, setAutoScroll] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(
    () =>
      entries.filter((entry) => {
        if (levelFilter !== 'all' && entry.level !== levelFilter) return false
        if (filter) {
          const text = entry.args
            .map((a) => (typeof a === 'string' ? stripAnsi(a) : JSON.stringify(a)))
            .join(' ')
          if (!text.toLowerCase().includes(filter.toLowerCase())) return false
        }
        return true
      }),
    [entries, filter, levelFilter],
  )

  useEffect(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [filtered.length, autoScroll])

  const handleLevelChange = useCallback(
    (e: SelectChangeEvent<string>) => setLevelFilter(e.target.value),
    [setLevelFilter],
  )
  const handleAutoScrollChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setAutoScroll(e.target.checked),
    [setAutoScroll],
  )

  return {
    entries,
    clearConsole,
    filter,
    setFilter,
    levelFilter,
    autoScroll,
    bottomRef,
    filtered,
    handleLevelChange,
    handleAutoScrollChange,
  }
}

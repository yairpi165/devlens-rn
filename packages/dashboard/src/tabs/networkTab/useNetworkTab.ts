import { useCallback, useMemo, useState } from 'react'

import { useDevToolsStore } from '../../store'

/**
 *
 */
export function useNetworkTab() {
  const entries = useDevToolsStore((s) => s.networkEntries)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filter, setFilter] = useState('')

  const filtered = useMemo(
    () =>
      filter
        ? entries.filter((e) => e.request.url.toLowerCase().includes(filter.toLowerCase()))
        : entries,
    [entries, filter],
  )

  const selected = useMemo(
    () => filtered.find((e) => e.request.id === selectedId) ?? null,
    [filtered, selectedId],
  )

  const handleItemClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const id = e.currentTarget.dataset.id
    if (id) setSelectedId(id)
  }, [])

  const requestCountLabel = `${filtered.length} requests`

  return {
    entries,
    selectedId,
    filter,
    setFilter,
    filtered,
    selected,
    handleItemClick,
    requestCountLabel,
  }
}

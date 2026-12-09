import { useCallback, useMemo, useRef, useState } from 'react'

import { sendToDashboardServer } from '../../hooks/useWebSocket'
import { useDevToolsStore } from '../../store'

import { deepParseJson } from './utils'

const SNAPSHOT_TIMEOUT = 5_000

/**
 *
 */
export function useMMKVTab() {
  const snapshot = useDevToolsStore((s) => s.snapshot)
  const appConnected = useDevToolsStore((s) => s.appConnected)

  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [section, setSection] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [valueSearch, setValueSearch] = useState('')
  const requestCounter = useRef(0)

  const requestSnapshot = useCallback(() => {
    const requestId = ++requestCounter.current
    setLoading(true)
    sendToDashboardServer({ type: 'request_snapshot' })

    const cleanup = () => {
      clearTimeout(timeout)
      unsub()
    }

    const timeout = setTimeout(() => {
      if (requestCounter.current === requestId) {
        setLoading(false)
      }
      unsub()
    }, SNAPSHOT_TIMEOUT)

    const unsub = useDevToolsStore.subscribe((state) => {
      if (state.snapshot && requestCounter.current === requestId) {
        setLoading(false)
        cleanup()
      }
    })

    return cleanup
  }, [])

  const data = useMemo(
    () => (snapshot ? (section === 0 ? snapshot.mmkv.plain : snapshot.mmkv.encrypted) : null),
    [snapshot, section],
  )

  const filteredKeys = useMemo(() => {
    if (!data) return []
    return search
      ? data.keys.filter((k) => k.toLowerCase().includes(search.toLowerCase()))
      : data.keys
  }, [data, search])

  const selectedValue = useMemo(
    () => (selectedKey && data ? data.data[selectedKey] : null),
    [selectedKey, data],
  )

  const parsedSelectedValue = useMemo(
    () => (selectedValue !== null ? deepParseJson(selectedValue) : null),
    [selectedValue],
  )

  const handleTabChange = useCallback(
    (_: React.SyntheticEvent, value: number) => {
      setSection(value)
      setSelectedKey(null)
    },
    [setSection, setSelectedKey],
  )

  const handleKeySelect = useCallback(
    (key: string) => {
      setSelectedKey(key)
      setValueSearch('')
    },
    [setSelectedKey, setValueSearch],
  )

  const plainTabLabel = snapshot ? `Plain (${snapshot.mmkv.plain.keys.length})` : 'Plain'
  const encryptedTabLabel = snapshot
    ? `Encrypted (${snapshot.mmkv.encrypted.keys.length})`
    : 'Encrypted'
  const formattedTimestamp = snapshot ? new Date(snapshot.meta.timestamp).toLocaleTimeString() : ''
  const emptyStateDescription = appConnected
    ? 'Requesting snapshot from app...'
    : 'Waiting for app to connect...'

  return {
    snapshot,
    appConnected,
    selectedKey,
    section,
    search,
    setSearch,
    loading,
    valueSearch,
    setValueSearch,
    requestSnapshot,
    filteredKeys,
    parsedSelectedValue,
    handleTabChange,
    handleKeySelect,
    plainTabLabel,
    encryptedTabLabel,
    formattedTimestamp,
    emptyStateDescription,
  }
}

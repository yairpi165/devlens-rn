import type { RefObject } from 'react'

import type { AnalyticsEvent } from '../../store'
import type { SessionStats } from '../../types'

export type AnalyticsTabModel = {
  filter: string
  setFilter: (value: string) => void
  filtered: AnalyticsEvent[]
  stats: SessionStats
  bottomRef: RefObject<HTMLDivElement>
}

export type StatsPanelProps = { stats: SessionStats }

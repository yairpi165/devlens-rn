import React from 'react'

import InsightsIcon from '@mui/icons-material/Insights'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import type { SxProps, Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'

import { EmptyState, JsonTree, SearchField } from '../../components'

import { StatsPanel } from './StatsPanel'
import { useAnalyticsTab } from './useAnalyticsTab'
import { formatEventTime } from './utils'

const rootSx: SxProps<Theme> = { display: 'flex', flexDirection: 'column', height: '100%' }

const toolbarSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  px: 2,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  flexShrink: 0,
  bgcolor: 'background.paper',
}

const searchFieldSx: SxProps<Theme> = { maxWidth: 280 }

const countContainerSx: SxProps<Theme> = { ml: 'auto' }

const countChipSx: SxProps<Theme> = { borderColor: 'divider', color: 'text.secondary' }

const listSx: SxProps<Theme> = { flex: 1, overflowY: 'auto', px: 2, py: 1 }

const eventRowSx: SxProps<Theme> = {
  borderBottom: 1,
  borderColor: 'divider',
  py: 1,
}

const eventHeaderSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 1 }

const emptyIconSx: SxProps<Theme> = { fontSize: 40 }

const emptyIcon = <InsightsIcon sx={emptyIconSx} />

/**
 *
 */
export const AnalyticsTab: React.FC = () => {
  const { filter, setFilter, filtered, stats, bottomRef } = useAnalyticsTab()
  const countLabel = filter
    ? `${filtered.length} / ${stats.analyticsEventCount} events`
    : `${filtered.length} events`

  return (
    <Box sx={rootSx}>
      <StatsPanel stats={stats} />
      <Box sx={toolbarSx}>
        <SearchField
          value={filter}
          onChange={setFilter}
          placeholder="Filter events..."
          fullWidth={false}
          sx={searchFieldSx}
        />
        <Box sx={countContainerSx}>
          <Chip label={countLabel} size="small" variant="outlined" sx={countChipSx} />
        </Box>
      </Box>

      <Box sx={listSx}>
        {filtered.length === 0 && (
          <EmptyState
            icon={emptyIcon}
            title="No analytics events"
            description="Waiting for app..."
          />
        )}
        {filtered.map((event, i) => (
          <Box key={`${event.timestamp}-${i}`} sx={eventRowSx}>
            <Box sx={eventHeaderSx}>
              <Typography variant="body2" color="primary">
                {event.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatEventTime(event.timestamp)}
              </Typography>
            </Box>
            {event.props && <JsonTree data={event.props} />}
          </Box>
        ))}
        <div ref={bottomRef} />
      </Box>
    </Box>
  )
}

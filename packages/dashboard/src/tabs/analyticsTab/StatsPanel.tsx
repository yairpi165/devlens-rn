import React from 'react'

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import type { SxProps, Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'

import type { SessionStats } from '../../types'

import type { StatsPanelProps } from './types'

const rootSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 1,
  px: 2,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  flexShrink: 0,
}

const chipSx: SxProps<Theme> = { borderColor: 'divider' }

const STAT_ITEMS: Array<{ label: string; get: (s: SessionStats) => number }> = [
  { label: 'Actions', get: (s) => s.actionCount },
  { label: 'Network', get: (s) => s.networkCount },
  { label: 'Errors (4xx/5xx)', get: (s) => s.errorResponseCount },
  { label: 'Avg resp (ms)', get: (s) => s.avgResponseMs },
  { label: 'Console errors', get: (s) => s.consoleErrorCount },
  { label: 'Analytics events', get: (s) => s.analyticsEventCount },
  { label: 'State keys', get: (s) => s.stateKeyCount },
]

/**
 *
 */
export const StatsPanel: React.FC<StatsPanelProps> = ({ stats }) => {
  return (
    <Box sx={rootSx}>
      {STAT_ITEMS.map((item) => (
        <Chip
          key={item.label}
          size="small"
          variant="outlined"
          sx={chipSx}
          label={`${item.label}: ${item.get(stats)}`}
        />
      ))}
      <Typography variant="caption" color="text.secondary">
        {stats.topActionTypes.map((t) => `${t.type} (${t.count})`).join('  ·  ')}
      </Typography>
    </Box>
  )
}

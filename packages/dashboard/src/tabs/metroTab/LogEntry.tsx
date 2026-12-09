import React from 'react'

import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'

import { LogArg } from './LogArg'
import type { LogEntryProps } from './types'
import { useLogEntry } from './useLogEntry'

// ── Sx constants ────────────────────────────────────────────────────

const argContainerSx: SxProps<Theme> = { flex: 1, minWidth: 0 }

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const LogEntry: React.FC<LogEntryProps> = React.memo(({ entry, index }) => {
  const { time, entrySx, timestampSx, labelSx, color } = useLogEntry(
    entry.timestamp,
    entry.level,
    entry.args,
  )

  return (
    <Box key={`${entry.timestamp}-${index}`} sx={entrySx}>
      <Typography component="span" sx={timestampSx}>
        {time}
      </Typography>
      <Typography component="span" sx={labelSx}>
        {entry.level}
      </Typography>
      <Box sx={argContainerSx}>
        {entry.args.map((arg, argIdx) => (
          <LogArg key={argIdx} arg={arg} color={color} />
        ))}
      </Box>
    </Box>
  )
})

LogEntry.displayName = 'LogEntry'

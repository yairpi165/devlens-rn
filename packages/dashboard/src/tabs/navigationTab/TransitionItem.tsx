import React from 'react'

import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import { iconFontSize12Sx } from './constants'
import type { TransitionItemProps } from './types'
import { useTransitionItem } from './useTransitionItem'

// ── Styles ──────────────────────────────────────────────────────────

const headerSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  mb: 0.5,
}

const routeRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  ml: 0.5,
}

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const TransitionItem: React.FC<TransitionItemProps> = (props) => {
  const { from, to, action } = props
  const {
    time,
    handleClick,
    isLatest,
    rootSx,
    actionChipSx,
    latestChipSx,
    timeSx,
    fromTextSx,
    toTextSx,
  } = useTransitionItem(props)

  return (
    <Box sx={rootSx} onClick={handleClick}>
      <Box sx={headerSx}>
        <Typography variant="caption" sx={timeSx}>
          {time}
        </Typography>
        <Chip label={action} size="small" sx={actionChipSx} />
        {isLatest && <Chip label="latest" size="small" sx={latestChipSx} />}
      </Box>
      <Box sx={routeRowSx}>
        {from ? (
          <>
            <Typography variant="body2" sx={fromTextSx}>
              {from}
            </Typography>
            <ArrowForwardIcon sx={iconFontSize12Sx} />
          </>
        ) : (
          <ArrowForwardIcon sx={iconFontSize12Sx} />
        )}
        <Typography variant="body2" sx={toTextSx}>
          {to}
        </Typography>
      </Box>
    </Box>
  )
}

import React from 'react'

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import { COLOR_NUMBER, COLOR_SUCCESS, MONO_FONT } from '../../constants'

import { NAV_CHIP_FONT_SIZE, NAV_CHIP_HEIGHT, NAV_PARAM_FONT_SIZE } from './constants'
import type { RouteParamsProps } from './types'
import { useRouteParams } from './useRouteParams'

// ── Styles ──────────────────────────────────────────────────────────

const chipSx = {
  height: NAV_CHIP_HEIGHT,
  fontSize: NAV_CHIP_FONT_SIZE,
  borderColor: 'divider',
  color: 'text.disabled',
  cursor: 'pointer',
}

const containerSx = {
  display: 'inline-flex',
  gap: 0.5,
  flexWrap: 'wrap',
}

const entrySx = {
  fontSize: NAV_PARAM_FONT_SIZE,
  fontFamily: MONO_FONT,
  color: COLOR_SUCCESS,
}

const valueStyle = { color: COLOR_NUMBER }

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const RouteParams: React.FC<RouteParamsProps> = (props) => {
  const { showParams, formattedParams, chipLabel, handleChipClick } = useRouteParams(props)

  return (
    <>
      <Chip
        label={chipLabel}
        size="small"
        variant="outlined"
        onClick={handleChipClick}
        sx={chipSx}
      />
      {showParams && (
        <Box sx={containerSx}>
          {formattedParams.map(({ key, display }) => (
            <Typography key={key} component="span" sx={entrySx}>
              {key}=<span style={valueStyle}>{display}</span>
            </Typography>
          ))}
        </Box>
      )}
    </>
  )
}

import React from 'react'

import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'

import { NavTreeNode } from './NavTreeNode'
import { RouteParams } from './RouteParams'
import type { NavTreeRouteProps } from './types'
import { useNavTreeRoute } from './useNavTreeRoute'

// ── Styles ──────────────────────────────────────────────────────────

const wrapperSx = { py: 0.25 }

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const NavTreeRoute: React.FC<NavTreeRouteProps> = (props) => {
  const { route, isActive, onRouteClick } = props
  const {
    hasNestedState,
    hasParams,
    handleClick,
    rowSx,
    textSx,
    dotSx,
    nameButtonSx,
    activeChipSx,
  } = useNavTreeRoute(props)

  return (
    <Box sx={wrapperSx}>
      <Box sx={rowSx}>
        <FiberManualRecordIcon sx={dotSx} />
        <IconButton size="small" onClick={handleClick} sx={nameButtonSx}>
          <Typography component="span" variant="body2" sx={textSx}>
            {route.name}
          </Typography>
        </IconButton>
        {isActive && <Chip label="active" size="small" sx={activeChipSx} />}
        {hasParams && <RouteParams params={route.params!} />}
      </Box>
      {hasNestedState && <NavTreeNode state={route.state!} depth={0} onRouteClick={onRouteClick} />}
    </Box>
  )
}

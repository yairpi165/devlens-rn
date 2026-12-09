import React from 'react'

import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import LayersIcon from '@mui/icons-material/Layers'
import TabIcon from '@mui/icons-material/Tab'
import ViewSidebarIcon from '@mui/icons-material/ViewSidebar'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'

import {
  COLOR_MUTED,
  COLOR_NUMBER,
  COLOR_PRIMARY,
  COLOR_PRIMARY_HOVER,
  COLOR_SUCCESS,
  FONT_SIZE_XXS,
} from '../../constants'

import { iconButtonNopadSx, iconFontSize14Sx, iconFontSize16Sx } from './constants'
import { NavTreeRoute } from './NavTreeRoute'
import type { NavTreeNodeProps, NavType } from './types'
import type { NavTypeConfig } from './types'
import { useNavTreeNode } from './useNavTreeNode'

// ── Navigator type config ───────────────────────────────────────────

const NAV_TYPE_CONFIG: Record<string, NavTypeConfig> = {
  stack: { icon: <LayersIcon sx={iconFontSize14Sx} />, color: COLOR_PRIMARY, label: 'Stack' },
  tab: { icon: <TabIcon sx={iconFontSize14Sx} />, color: COLOR_SUCCESS, label: 'Tab' },
  drawer: { icon: <ViewSidebarIcon sx={iconFontSize14Sx} />, color: COLOR_NUMBER, label: 'Drawer' },
}

const defaultNavTypeIcon = <LayersIcon sx={iconFontSize14Sx} />

function getNavTypeConfig(type: NavType): NavTypeConfig {
  return NAV_TYPE_CONFIG[type] ?? { icon: defaultNavTypeIcon, color: COLOR_MUTED, label: type }
}

// ── Styles ──────────────────────────────────────────────────────────

const indentSx = { ml: 2.5 }
const noIndentSx = { ml: 0 }

const headerSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  py: 0.5,
  cursor: 'pointer',
  '&:hover': { bgcolor: COLOR_PRIMARY_HOVER },
  borderRadius: 1,
  px: 0.5,
}

const childrenContainerSx = {
  ml: 1.5,
  borderLeft: '1px solid',
  borderColor: 'divider',
  pl: 1.5,
}

const getChipSx = (color: string) => ({
  height: 22,
  fontSize: FONT_SIZE_XXS,
  fontWeight: 700,
  borderColor: color,
  color,
  '& .MuiChip-icon': { color },
})

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const NavTreeNode: React.FC<NavTreeNodeProps> = (props) => {
  const { depth = 0, onRouteClick } = props
  const { expanded, type, activeIndex, routes, toggleExpanded, routeCount } = useNavTreeNode(props)

  const config = getNavTypeConfig(type)
  const chipSx = getChipSx(config.color)
  const rootSx = depth > 0 ? indentSx : noIndentSx

  return (
    <Box sx={rootSx}>
      <Box sx={headerSx} onClick={toggleExpanded}>
        <IconButton size="small" sx={iconButtonNopadSx}>
          {expanded ? (
            <ExpandMoreIcon sx={iconFontSize16Sx} />
          ) : (
            <ChevronRightIcon sx={iconFontSize16Sx} />
          )}
        </IconButton>
        <Chip icon={config.icon} label={config.label} size="small" variant="outlined" sx={chipSx} />
        <Typography variant="caption" color="text.disabled">
          {routeCount}
        </Typography>
      </Box>

      <Collapse in={expanded}>
        <Box sx={childrenContainerSx}>
          {routes.map((route, idx) => (
            <NavTreeRoute
              key={route.key ?? `${route.name}-${idx}`}
              route={route}
              isActive={idx === activeIndex}
              onRouteClick={onRouteClick}
            />
          ))}
        </Box>
      </Collapse>
    </Box>
  )
}

import React from 'react'

import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'

import type { RouteStackItemProps } from './types'
import { useRouteStackItem } from './useRouteStackItem'

// ── Styles ──────────────────────────────────────────────────────────

const listItemSx = { borderBottom: 1, borderColor: 'divider' }
const buttonSx = { py: 0.75, px: 1.5 }
const iconContainerSx = { minWidth: 28 }
const secondaryTypographyProps = { variant: 'caption' as const }

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const RouteStackItem: React.FC<RouteStackItemProps> = (props) => {
  const { entry } = props
  const { time, handleClick, navigateIconSx, primaryTypographyProps } = useRouteStackItem(props)

  return (
    <ListItem disablePadding sx={listItemSx}>
      <ListItemButton sx={buttonSx} onClick={handleClick}>
        <ListItemIcon sx={iconContainerSx}>
          <NavigateNextIcon sx={navigateIconSx} />
        </ListItemIcon>
        <ListItemText
          primary={entry.to}
          secondary={time}
          primaryTypographyProps={primaryTypographyProps}
          secondaryTypographyProps={secondaryTypographyProps}
        />
      </ListItemButton>
    </ListItem>
  )
}

import React from 'react'

import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DataObjectIcon from '@mui/icons-material/DataObject'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExploreIcon from '@mui/icons-material/Explore'
import PushPinIcon from '@mui/icons-material/PushPin'
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined'
import RouteIcon from '@mui/icons-material/Route'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import Paper from '@mui/material/Paper'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { EmptyState } from '../../components/emptyState'
import { JsonTree } from '../../components/jsonTree'
import { ResizablePanel } from '../../components/resizablePanel'

import {
  iconButtonNopadSx,
  iconFontSize16Sx,
  iconFontSize20Sx,
  iconFontSize48Sx,
} from './constants'
import { NavTreeNode } from './NavTreeNode'
import { RouteStackItem } from './RouteStackItem'
import * as s from './styles'
import { TransitionItem } from './TransitionItem'
import { useNavigationTab } from './useNavigationTab'
import { isNavStateObj } from './utils'

const emptyStateIcon = <ExploreIcon sx={iconFontSize48Sx} />

/**
 *
 */
export const NavigationTab: React.FC = () => {
  const {
    navState,
    navHistory,
    rawPanelOpen,
    rawPanelPinned,
    transitionsOpen,
    routeStackOpen,
    rawSearch,
    handleRouteClick,
    toggleTransitionsOpen,
    toggleRouteStackOpen,
    toggleRawPanel,
    toggleRawPanelPinned,
    clearRawSearch,
    reversedHistory,
  } = useNavigationTab()

  const transitionsListSx = routeStackOpen ? s.transitionsListExpandedSx : s.transitionsListFullSx
  const rawToggleIconSx = s.getRawToggleIconSx(rawPanelOpen)
  const pinIconSx = s.getRawPanelPinIconSx(rawPanelPinned)
  const rawPanelTooltip = rawPanelOpen ? 'Close raw state' : 'Show raw state'
  const pinTooltip = rawPanelPinned ? 'Unpin panel' : 'Pin panel open'
  const navTimestamp = navState ? new Date(navState.timestamp).toLocaleTimeString() : ''

  return (
    <Box sx={s.rootSx}>
      <ResizablePanel defaultWidth={320}>
        <Box onClick={toggleTransitionsOpen} sx={s.transitionsHeaderSx}>
          <IconButton size="small" sx={iconButtonNopadSx}>
            {transitionsOpen ? (
              <ExpandMoreIcon sx={iconFontSize16Sx} />
            ) : (
              <ChevronRightIcon sx={iconFontSize16Sx} />
            )}
          </IconButton>
          <SwapHorizIcon sx={s.swapHorizIconSx} />
          <Typography variant="overline" sx={s.transitionsLabelSx}>
            Transitions
          </Typography>
          <Chip label={navHistory.length} size="small" sx={s.transitionsCountChipSx} />
        </Box>
        {transitionsOpen && (
          <Box sx={transitionsListSx}>
            {navHistory.length === 0 ? (
              <Box sx={s.emptyStateCenterSx}>
                <Typography variant="caption" color="text.disabled">
                  No transitions yet
                </Typography>
              </Box>
            ) : (
              reversedHistory.map((entry, i) => (
                <TransitionItem
                  key={`${entry.timestamp}-${i}`}
                  from={entry.from}
                  to={entry.to}
                  action={entry.action}
                  timestamp={entry.timestamp}
                  isLatest={i === 0}
                  onClick={handleRouteClick}
                />
              ))
            )}
          </Box>
        )}

        <Box onClick={toggleRouteStackOpen} sx={s.routeStackHeaderSx}>
          <IconButton size="small" sx={iconButtonNopadSx}>
            {routeStackOpen ? (
              <ExpandMoreIcon sx={iconFontSize16Sx} />
            ) : (
              <ChevronRightIcon sx={iconFontSize16Sx} />
            )}
          </IconButton>
          <RouteIcon sx={s.routeIconSx} />
          <Typography variant="overline" sx={s.routeStackLabelSx}>
            Route Stack
          </Typography>
          <Chip label={navHistory.length} size="small" sx={s.routeStackCountChipSx} />
        </Box>
        {routeStackOpen && (
          <List disablePadding dense sx={s.routeListSx}>
            {navHistory.length === 0 && (
              <Box sx={s.emptyStateCenterSx}>
                <Typography variant="caption" color="text.disabled">
                  No routes yet
                </Typography>
              </Box>
            )}
            {reversedHistory.map((entry, i) => (
              <RouteStackItem
                key={`route-${entry.timestamp}-${i}`}
                entry={entry}
                isFirst={i === 0}
                onRouteClick={handleRouteClick}
              />
            ))}
          </List>
        )}
      </ResizablePanel>

      <Box sx={s.centerPanelSx}>
        {navState ? (
          <Box sx={s.centerPanelContentSx}>
            <Box sx={s.currentRouteHeaderSx}>
              <Typography variant="overline" color="text.secondary">
                Current Route
              </Typography>
              <Chip
                label={navState.currentRoute}
                color="primary"
                size="small"
                sx={s.currentRouteChipSx}
              />
              <Typography variant="caption" color="text.disabled">
                {navTimestamp}
              </Typography>
              <Box sx={s.rawToggleContainerSx}>
                <Tooltip title={rawPanelTooltip}>
                  <IconButton size="small" onClick={toggleRawPanel} sx={rawToggleIconSx}>
                    <DataObjectIcon sx={iconFontSize20Sx} />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
            <Paper sx={s.navTreePaperSx}>
              {isNavStateObj(navState.state) ? (
                <NavTreeNode state={navState.state} onRouteClick={handleRouteClick} />
              ) : (
                <Typography variant="body2" color="text.disabled">
                  Invalid navigation state
                </Typography>
              )}
            </Paper>
          </Box>
        ) : (
          <EmptyState
            icon={emptyStateIcon}
            title="No navigation state available"
            description="Make sure trackNavigation() is called in your app"
          />
        )}
      </Box>

      {rawPanelOpen && navState && (
        <ResizablePanel defaultWidth={400} side="right">
          <Box sx={s.rawPanelHeaderSx}>
            <DataObjectIcon sx={s.rawPanelIconSx} />
            <Typography variant="overline" color="text.secondary">
              Raw State
            </Typography>
            <Box sx={s.rawPanelPinContainerSx}>
              <Tooltip title={pinTooltip}>
                <IconButton size="small" onClick={toggleRawPanelPinned} sx={pinIconSx}>
                  {rawPanelPinned ? (
                    <PushPinIcon sx={iconFontSize16Sx} />
                  ) : (
                    <PushPinOutlinedIcon sx={iconFontSize16Sx} />
                  )}
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
          {rawSearch && (
            <Box sx={s.rawSearchBarSx}>
              <Typography variant="caption" color="text.disabled">
                Searching:
              </Typography>
              <Chip
                label={rawSearch}
                size="small"
                onDelete={clearRawSearch}
                sx={s.rawSearchChipSx}
              />
            </Box>
          )}
          <Box sx={s.rawPanelContentSx}>
            <Paper sx={s.rawPanelPaperSx}>
              <JsonTree data={navState.state} focus={rawSearch} />
            </Paper>
          </Box>
        </ResizablePanel>
      )}
    </Box>
  )
}

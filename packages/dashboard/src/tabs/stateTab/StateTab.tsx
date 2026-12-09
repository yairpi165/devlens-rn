import React from 'react'

import AccountTreeIcon from '@mui/icons-material/AccountTree'
import FilterListIcon from '@mui/icons-material/FilterList'
import FilterListOffIcon from '@mui/icons-material/FilterListOff'
import TouchAppIcon from '@mui/icons-material/TouchApp'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { ActionList } from '../../components/actionList'
import { EmptyState } from '../../components/emptyState'
import { JsonTree } from '../../components/jsonTree'
import { ResizablePanel } from '../../components/resizablePanel'
import { SearchField } from '../../components/searchField'
import { COLOR_SURFACE_DARK, FONT_SIZE_SM } from '../../constants'

import { ActionDetail } from './ActionDetail'
import { useStateTab } from './useStateTab'

// ── Sx constants ────────────────────────────────────────────────────

const rootSx = { display: 'flex', height: '100%' } as const

const searchBoxSx = { p: 1.5, borderBottom: 1, borderColor: 'divider' } as const

const countBarSx = { px: 1.5, py: 0.75, borderBottom: 1, borderColor: 'divider' } as const

const countBarInnerSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
} as const

const filterButtonSx = { p: 0.25 } as const

const filterIconActiveSx = { fontSize: 16, color: 'primary.main' } as const

const filterIconInactiveSx = { fontSize: 16, color: 'text.disabled' } as const

const rightPanelSx = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
} as const

const tabsSx = { borderBottom: 1, borderColor: 'divider', minHeight: 40, flexShrink: 0 } as const

const tabIconSx = { fontSize: 16 } as const

const tabSx = { minHeight: 40, fontSize: FONT_SIZE_SM } as const

const contentAreaSx = { flex: 1, overflowY: 'auto', p: 3 } as const

const emptyActionIconSx = { fontSize: 48 } as const

const emptyStateIconSx = { fontSize: 48 } as const

const stateHeaderSx = { display: 'flex', alignItems: 'center', gap: 2, mb: 2 } as const

const stateHeaderLabelSx = { flexShrink: 0 } as const

const stateSearchSx = { maxWidth: 300 } as const

const statePaperSx = { p: 1.5, bgcolor: COLOR_SURFACE_DARK } as const

// ── Icons (extracted from JSX) ──────────────────────────────────────

const actionDetailTabIcon = <TouchAppIcon sx={tabIconSx} />
const stateTreeTabIcon = <AccountTreeIcon sx={tabIconSx} />
const emptyActionIcon = <TouchAppIcon sx={emptyActionIconSx} />
const emptyStateIcon = <AccountTreeIcon sx={emptyStateIconSx} />

// ── StateTab ────────────────────────────────────────────────────────

/**
 *
 */
export const StateTab: React.FC = () => {
  const {
    currentState,
    selectedIndex,
    setSelectedIndex,
    filter,
    setFilter,
    hideNoChanges,
    rightPanel,
    stateSearch,
    setStateSearch,
    filteredActions,
    selectedAction,
    toggleHideNoChanges,
    handleTabChange,
    actionCountLabel,
    isFiltered,
    stateKeysLabel,
    stateSearchValue,
  } = useStateTab()

  return (
    <Box sx={rootSx}>
      {/* Left panel -- action list */}
      <ResizablePanel defaultWidth={320}>
        <Box sx={searchBoxSx}>
          <SearchField value={filter} onChange={setFilter} placeholder="Filter actions..." />
        </Box>
        <Box sx={countBarSx}>
          <Box sx={countBarInnerSx}>
            <Typography variant="caption" color="text.secondary">
              {actionCountLabel}
            </Typography>
            <Tooltip
              title={hideNoChanges ? 'Show all actions' : 'Hide actions without state changes'}
            >
              <IconButton size="small" onClick={toggleHideNoChanges} sx={filterButtonSx}>
                {hideNoChanges ? (
                  <FilterListIcon sx={filterIconActiveSx} />
                ) : (
                  <FilterListOffIcon sx={filterIconInactiveSx} />
                )}
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        <ActionList
          actions={filteredActions}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          isFiltered={isFiltered}
        />
      </ResizablePanel>

      {/* Right panel */}
      <Box sx={rightPanelSx}>
        <Tabs value={rightPanel} onChange={handleTabChange} sx={tabsSx}>
          <Tab icon={actionDetailTabIcon} iconPosition="start" label="Action Detail" sx={tabSx} />
          <Tab icon={stateTreeTabIcon} iconPosition="start" label="State Tree" sx={tabSx} />
        </Tabs>

        <Box sx={contentAreaSx}>
          {rightPanel === 0 ? (
            selectedAction ? (
              <ActionDetail action={selectedAction} />
            ) : (
              <EmptyState
                icon={emptyActionIcon}
                title="Select an action to view details"
                description="Click on an action in the left panel to inspect its payload and state changes"
              />
            )
          ) : currentState ? (
            <Box>
              <Box sx={stateHeaderSx}>
                <Typography variant="overline" color="text.secondary" sx={stateHeaderLabelSx}>
                  {stateKeysLabel}
                </Typography>
                <SearchField
                  value={stateSearch}
                  onChange={setStateSearch}
                  placeholder="Search state..."
                  sx={stateSearchSx}
                />
              </Box>
              <Paper sx={statePaperSx}>
                <JsonTree data={currentState} search={stateSearchValue} />
              </Paper>
            </Box>
          ) : (
            <EmptyState
              icon={emptyStateIcon}
              title="No state available yet"
              description="State will appear when the app connects and dispatches an action"
            />
          )}
        </Box>
      </Box>
    </Box>
  )
}

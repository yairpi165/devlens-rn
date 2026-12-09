import React from 'react'

import PublicIcon from '@mui/icons-material/Public'
import TouchAppIcon from '@mui/icons-material/TouchApp'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'

import { EmptyState } from '../../components/emptyState'
import { ResizablePanel } from '../../components/resizablePanel'
import { SearchField } from '../../components/searchField'
import { FONT_SIZE_SM, FONT_SIZE_XXS, MONO_FONT } from '../../constants'
import type { NetworkEntry } from '../../types'

import { RequestDetail } from './RequestDetail'
import { useNetworkTab } from './useNetworkTab'
import { formatTime, getPathname, statusChipColor } from './utils'

// ── Constants ───────────────────────────────────────────────────────

const DEFAULT_LIST_WIDTH = 440
const EMPTY_LIST_ICON_SIZE = 40
const EMPTY_DETAIL_ICON_SIZE = 48

// ── Sx constants ────────────────────────────────────────────────────

const rootSx = { display: 'flex', height: '100%' } as const

const searchBoxSx = { p: 1.5, borderBottom: 1, borderColor: 'divider' } as const

const countBarSx = { px: 1.5, py: 0.75, borderBottom: 1, borderColor: 'divider' } as const

const listSx = { overflowY: 'auto', flex: 1 } as const

const emptyIconSx = { fontSize: EMPTY_LIST_ICON_SIZE } as const

const listItemSx = { py: 1, px: 1.5, borderBottom: 1, borderColor: 'divider' } as const

const listItemRowSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  width: '100%',
  minWidth: 0,
} as const

const monoChipSx = {
  fontWeight: 600,
  minWidth: 52,
  fontFamily: MONO_FONT,
  fontSize: FONT_SIZE_XXS,
} as const

const statusChipSx = {
  minWidth: 36,
  fontFamily: MONO_FONT,
  fontSize: FONT_SIZE_XXS,
} as const

const pathnameSx = {
  flex: 1,
  fontFamily: MONO_FONT,
  fontSize: FONT_SIZE_SM,
} as const

const metaContainerSx = { display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 } as const

const durationSx = { fontFamily: MONO_FONT } as const

const timeSx = { fontVariantNumeric: 'tabular-nums' } as const

const detailPanelSx = { flex: 1, overflowY: 'auto', minWidth: 0, p: 3 } as const

const emptyDetailIconSx = { fontSize: EMPTY_DETAIL_ICON_SIZE } as const

// ── Icons (extracted from JSX) ──────────────────────────────────────

const emptyListIcon = <PublicIcon sx={emptyIconSx} />
const emptyDetailIcon = <TouchAppIcon sx={emptyDetailIconSx} />

// ── NetworkTab ──────────────────────────────────────────────────────

/**
 *
 */
export const NetworkTab: React.FC = () => {
  const { filter, setFilter, filtered, selected, handleItemClick, requestCountLabel } =
    useNetworkTab()

  const renderEntry = (entry: NetworkEntry) => {
    const time = formatTime(entry.request.timestamp)
    const status = entry.response?.status
    const duration = entry.response?.duration
    const pathname = getPathname(entry.request.url)

    return (
      <ListItemButton
        key={entry.request.id}
        selected={entry.request.id === (selected?.request.id ?? null)}
        data-id={entry.request.id}
        onClick={handleItemClick}
        sx={listItemSx}
      >
        <Box sx={listItemRowSx}>
          <Chip
            label={entry.request.method}
            size="small"
            color="primary"
            variant="outlined"
            sx={monoChipSx}
          />
          {status && (
            <Chip
              label={status}
              size="small"
              color={statusChipColor(status)}
              variant="filled"
              sx={statusChipSx}
            />
          )}
          <Typography variant="body2" noWrap sx={pathnameSx}>
            {pathname}
          </Typography>
          <Box sx={metaContainerSx}>
            {duration != null && (
              <Typography variant="caption" color="text.disabled" sx={durationSx}>
                {duration}ms
              </Typography>
            )}
            <Typography variant="caption" color="text.disabled" sx={timeSx}>
              {time}
            </Typography>
          </Box>
        </Box>
      </ListItemButton>
    )
  }

  return (
    <Box sx={rootSx}>
      <ResizablePanel defaultWidth={DEFAULT_LIST_WIDTH}>
        <Box sx={searchBoxSx}>
          <SearchField value={filter} onChange={setFilter} placeholder="Filter by URL..." />
        </Box>
        <Box sx={countBarSx}>
          <Typography variant="caption" color="text.secondary">
            {requestCountLabel}
          </Typography>
        </Box>
        <List disablePadding dense sx={listSx}>
          {filtered.length === 0 && (
            <EmptyState icon={emptyListIcon} title="No network requests yet" />
          )}
          {filtered.map(renderEntry)}
        </List>
      </ResizablePanel>

      <Box sx={detailPanelSx}>
        {selected ? (
          <RequestDetail entry={selected} />
        ) : (
          <EmptyState
            icon={emptyDetailIcon}
            title="Select a request to view details"
            description="Click on a request in the left panel to inspect headers and body"
          />
        )}
      </Box>
    </Box>
  )
}

import React from 'react'

import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import TerminalIcon from '@mui/icons-material/Terminal'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import type { SxProps, Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'

import { EmptyState, SearchField } from '../../components'
import { COLOR_SURFACE_DARK } from '../../constants'

import { LogEntry } from './LogEntry'
import { useMetroTab } from './useMetroTab'

// ── Sx constants ────────────────────────────────────────────────────

const rootSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
}

const toolbarSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  px: 2,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  flexShrink: 0,
  bgcolor: 'background.paper',
}

const searchFieldSx: SxProps<Theme> = { maxWidth: 280 }

const levelFormControlSx: SxProps<Theme> = { minWidth: 120 }

const levelSelectSx: SxProps<Theme> = { fontSize: '0.8rem', bgcolor: COLOR_SURFACE_DARK }

const autoScrollLabelSx: SxProps<Theme> = { ml: 0 }

const deleteIconSx: SxProps<Theme> = { fontSize: 16 }

const clearButtonSx: SxProps<Theme> = { color: 'text.secondary', borderColor: 'divider' }

const entryCountContainerSx: SxProps<Theme> = { ml: 'auto' }

const entryCountChipSx: SxProps<Theme> = { borderColor: 'divider', color: 'text.secondary' }

const logListSx: SxProps<Theme> = {
  flex: 1,
  overflowY: 'auto',
  fontFamily: '"JetBrains Mono", "Fira Code", Menlo, monospace',
  fontSize: '0.75rem',
}

const emptyStateIconSx: SxProps<Theme> = { fontSize: 40 }

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const MetroTab: React.FC = () => {
  const {
    clearConsole,
    filter,
    setFilter,
    levelFilter,
    autoScroll,
    bottomRef,
    filtered,
    handleLevelChange,
    handleAutoScrollChange,
  } = useMetroTab()
  const autoScrollLabel = <Typography variant="body2">Auto-scroll</Typography>
  const deleteIcon = <DeleteOutlineIcon sx={deleteIconSx} />
  const emptyStateIcon = <TerminalIcon sx={emptyStateIconSx} />
  const entryCountLabel = `${filtered.length} entries`

  return (
    <Box sx={rootSx}>
      <Box sx={toolbarSx}>
        <SearchField
          value={filter}
          onChange={setFilter}
          placeholder="Filter logs..."
          fullWidth={false}
          sx={searchFieldSx}
        />
        <FormControl size="small" sx={levelFormControlSx}>
          <Select value={levelFilter} onChange={handleLevelChange} sx={levelSelectSx}>
            <MenuItem value="all">All levels</MenuItem>
            <MenuItem value="error">Errors</MenuItem>
            <MenuItem value="warn">Warnings</MenuItem>
            <MenuItem value="log">Log</MenuItem>
            <MenuItem value="info">Info</MenuItem>
            <MenuItem value="debug">Debug</MenuItem>
          </Select>
        </FormControl>
        <FormControlLabel
          control={<Checkbox checked={autoScroll} onChange={handleAutoScrollChange} size="small" />}
          label={autoScrollLabel}
          sx={autoScrollLabelSx}
        />
        <Button
          variant="outlined"
          color="inherit"
          startIcon={deleteIcon}
          onClick={clearConsole}
          sx={clearButtonSx}
        >
          Clear
        </Button>
        <Box sx={entryCountContainerSx}>
          <Chip label={entryCountLabel} size="small" variant="outlined" sx={entryCountChipSx} />
        </Box>
      </Box>

      <Box sx={logListSx}>
        {filtered.length === 0 && (
          <EmptyState
            icon={emptyStateIcon}
            title="No log entries"
            description="Waiting for app..."
          />
        )}
        {filtered.map((entry, i) => (
          <LogEntry key={`${entry.timestamp}-${i}`} entry={entry} index={i} />
        ))}
        <div ref={bottomRef} />
      </Box>
    </Box>
  )
}

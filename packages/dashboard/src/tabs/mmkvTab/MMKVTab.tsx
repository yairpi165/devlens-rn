import React from 'react'

import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import RefreshIcon from '@mui/icons-material/Refresh'
import StorageIcon from '@mui/icons-material/Storage'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import List from '@mui/material/List'
import Paper from '@mui/material/Paper'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'

import { EmptyState } from '../../components/emptyState'
import { JsonTree } from '../../components/jsonTree'
import { ResizablePanel } from '../../components/resizablePanel'
import { SearchField } from '../../components/searchField'

import { KeyListItem } from './KeyListItem'
import * as s from './styles'
import { useMMKVTab } from './useMMKVTab'

const storageIconLarge = <StorageIcon sx={s.iconLargeSx} />
const lockOpenIcon = <LockOpenIcon sx={s.iconSmallSx} />
const lockIcon = <LockIcon sx={s.iconSmallSx} />

/**
 *
 */
export const MMKVTab: React.FC = () => {
  const {
    snapshot,
    appConnected,
    selectedKey,
    section,
    search,
    setSearch,
    loading,
    valueSearch,
    setValueSearch,
    requestSnapshot,
    filteredKeys,
    parsedSelectedValue,
    handleTabChange,
    handleKeySelect,
    plainTabLabel,
    encryptedTabLabel,
    formattedTimestamp,
    emptyStateDescription,
  } = useMMKVTab()

  if (!snapshot) {
    const emptyStartIcon = loading ? (
      <CircularProgress size={s.EMPTY_STATE_SPINNER_SIZE} />
    ) : (
      <RefreshIcon />
    )

    return (
      <EmptyState
        icon={storageIconLarge}
        title="No MMKV snapshot available"
        description={emptyStateDescription}
      >
        {appConnected && (
          <Button
            variant="outlined"
            startIcon={emptyStartIcon}
            onClick={requestSnapshot}
            disabled={loading}
            sx={s.emptyStateButtonSx}
          >
            Take Snapshot
          </Button>
        )}
      </EmptyState>
    )
  }

  const refreshStartIcon = loading ? (
    <CircularProgress size={s.SMALL_SPINNER_SIZE} />
  ) : (
    <RefreshIcon sx={s.refreshIconSmallSx} />
  )

  return (
    <Box sx={s.rootSx}>
      <ResizablePanel defaultWidth={s.RESIZABLE_PANEL_DEFAULT_WIDTH}>
        <Tabs value={section} onChange={handleTabChange} variant="fullWidth" sx={s.tabsSx}>
          <Tab icon={lockOpenIcon} iconPosition="start" label={plainTabLabel} sx={s.tabItemSx} />
          <Tab icon={lockIcon} iconPosition="start" label={encryptedTabLabel} sx={s.tabItemSx} />
        </Tabs>
        <Box sx={s.metaBarSx}>
          <Typography variant="caption" color="text.disabled">
            {formattedTimestamp}
          </Typography>
          <Button
            size="small"
            startIcon={refreshStartIcon}
            onClick={requestSnapshot}
            disabled={loading || !appConnected}
            sx={s.refreshButtonSx}
          >
            Refresh
          </Button>
        </Box>
        <Box sx={s.searchContainerSx}>
          <SearchField value={search} onChange={setSearch} placeholder="Search keys..." />
        </Box>
        <List disablePadding dense sx={s.listSx}>
          {filteredKeys.map((key) => (
            <KeyListItem
              key={key}
              keyName={key}
              isSelected={key === selectedKey}
              onSelect={handleKeySelect}
            />
          ))}
        </List>
      </ResizablePanel>
      <Box sx={s.detailPanelSx}>
        {parsedSelectedValue !== null && selectedKey ? (
          <Box>
            <Box sx={s.detailHeaderSx}>
              <Typography variant="h6" color="primary.main" sx={s.selectedKeyTitleSx}>
                {selectedKey}
              </Typography>
              <SearchField
                value={valueSearch}
                onChange={setValueSearch}
                placeholder="Search in value..."
                fullWidth={false}
                sx={s.valueSearchSx}
              />
            </Box>
            <Paper sx={s.jsonPaperSx}>
              <JsonTree data={parsedSelectedValue} focus={valueSearch || undefined} />
            </Paper>
          </Box>
        ) : (
          <EmptyState icon={storageIconLarge} title="Select a key to view its value" />
        )}
      </Box>
    </Box>
  )
}

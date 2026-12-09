import React from 'react'

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'

import { FlatDiffView } from '../../components/flatDiffView'
import { JsonTree } from '../../components/jsonTree'
import { SearchField } from '../../components/searchField'
import { COLOR_SURFACE_DARK, FONT_SIZE_XXS, MONO_FONT } from '../../constants'
import { hasRealChanges } from '../../utils/diffUtils'

import type { ActionDetailProps } from './types'
import { useActionDetail } from './useActionDetail'

// ── Sx constants ────────────────────────────────────────────────────

const headerSx = { mb: 3 } as const

const typeSx = {
  fontFamily: MONO_FONT,
  fontWeight: 600,
  wordBreak: 'break-all',
} as const

const timestampSx = { display: 'block', mt: 0.5 } as const

const searchSx = { mt: 2, maxWidth: 350 } as const

const sectionSx = { mb: 3 } as const

const sectionHeaderSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  mb: 1,
} as const

const paperSx = { p: 1.5, bgcolor: COLOR_SURFACE_DARK } as const

const chipSx = { fontWeight: 700, fontSize: FONT_SIZE_XXS, letterSpacing: 0.5 } as const

// ── ActionDetail ────────────────────────────────────────────────────

/**
 *
 */
export const ActionDetail: React.FC<ActionDetailProps> = (props) => {
  const { action } = props
  const { search, setSearch, timestampLabel, searchTerm } = useActionDetail(props)

  return (
    <Box>
      {/* Header */}
      <Box sx={headerSx}>
        <Typography variant="h6" color="primary.main" sx={typeSx}>
          {action.type}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={timestampSx}>
          {timestampLabel}
        </Typography>
        <Box sx={searchSx}>
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search payload & state changes..."
          />
        </Box>
      </Box>

      {/* Action Object */}
      <Box sx={sectionSx}>
        <Box sx={sectionHeaderSx}>
          <Chip label="ACTION" size="small" variant="outlined" color="info" sx={chipSx} />
        </Box>
        <Paper sx={paperSx}>
          <JsonTree
            data={action.action ?? action.payload ?? { type: action.type }}
            search={searchTerm}
          />
        </Paper>
      </Box>

      {/* State Changes */}
      {action.stateDiff && hasRealChanges(action.stateDiff) && (
        <Box sx={sectionSx}>
          <Box sx={sectionHeaderSx}>
            <Chip
              label="STATE CHANGES"
              size="small"
              variant="outlined"
              color="warning"
              sx={chipSx}
            />
          </Box>
          <Paper sx={paperSx}>
            <FlatDiffView stateDiff={action.stateDiff} search={searchTerm} />
          </Paper>
        </Box>
      )}
    </Box>
  )
}

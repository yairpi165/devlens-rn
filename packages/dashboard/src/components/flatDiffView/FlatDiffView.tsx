import React from 'react'

import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { DiffRow } from './DiffRow'
import type { FlatDiffViewProps } from './types'
import { useFlatDiffView } from './useFlatDiffView'
import { mono } from './utils'

// ── Styles ──────────────────────────────────────────────────────────

const styles = {
  empty: { ...mono, color: 'text.disabled', fontStyle: 'italic', p: 1 },
} as const

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const FlatDiffView: React.FC<FlatDiffViewProps> = ({ stateDiff, search }) => {
  const { filtered } = useFlatDiffView({ stateDiff, search })

  if (filtered.length === 0) {
    return (
      <Typography sx={styles.empty}>
        {search ? 'No matching changes' : 'No state changes'}
      </Typography>
    )
  }

  return (
    <Box>
      {filtered.map((entry, i) => (
        <DiffRow key={`${entry.path}-${i}`} entry={entry} />
      ))}
    </Box>
  )
}

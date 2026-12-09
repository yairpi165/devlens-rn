import React from 'react'

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import { syntaxColors } from '../../theme'

import type { DiffRowProps } from './types'
import { formatValue, mono } from './utils'

// ── Styles ──────────────────────────────────────────────────────────

const styles = {
  row: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 0.75,
    py: 0.5,
    px: 1,
    borderRadius: 0.5,
    '&:hover': { bgcolor: 'action.hover' },
  },
  chip: {
    height: 18,
    fontSize: '0.55rem',
    fontWeight: 700,
    letterSpacing: 0.5,
    flexShrink: 0,
  },
  path: { ...mono, color: syntaxColors.key, flexShrink: 0 },
  arrow: { ...mono, color: 'text.disabled', flexShrink: 0, mx: 0.25 },
  oldValue: { ...mono, textDecoration: 'line-through', opacity: 0.6 },
  newValue: { ...mono, fontWeight: 600 },
} as const

// ── Component ───────────────────────────────────────────────────────

/**
 *
 */
export const DiffRow: React.FC<DiffRowProps> = React.memo(({ entry }) => {
  const { path, type, oldValue, newValue } = entry

  if (type === 'add') {
    const val = formatValue(newValue)
    const newValSx = { ...styles.newValue, color: val.color }
    return (
      <Box sx={styles.row}>
        <Chip label="ADD" size="small" color="success" variant="outlined" sx={styles.chip} />
        <Typography component="span" sx={styles.path}>
          {path}
        </Typography>
        <Typography component="span" sx={styles.arrow}>
          :
        </Typography>
        <Typography component="span" sx={newValSx}>
          {val.text}
        </Typography>
      </Box>
    )
  }

  if (type === 'remove') {
    const val = formatValue(oldValue)
    const oldValSx = { ...styles.oldValue, color: val.color }
    return (
      <Box sx={styles.row}>
        <Chip label="DEL" size="small" color="error" variant="outlined" sx={styles.chip} />
        <Typography component="span" sx={styles.path}>
          {path}
        </Typography>
        <Typography component="span" sx={styles.arrow}>
          :
        </Typography>
        <Typography component="span" sx={oldValSx}>
          {val.text}
        </Typography>
      </Box>
    )
  }

  // Change
  const oldVal = formatValue(oldValue)
  const newVal = formatValue(newValue)
  const oldValSx = { ...styles.oldValue, color: oldVal.color }
  const newValSx = { ...styles.newValue, color: newVal.color }
  return (
    <Box sx={styles.row}>
      <Chip label="UPD" size="small" color="warning" variant="outlined" sx={styles.chip} />
      <Typography component="span" sx={styles.path}>
        {path}
      </Typography>
      <Typography component="span" sx={styles.arrow}>
        :
      </Typography>
      <Typography component="span" sx={oldValSx}>
        {oldVal.text}
      </Typography>
      <Typography component="span" sx={styles.arrow}>
        →
      </Typography>
      <Typography component="span" sx={newValSx}>
        {newVal.text}
      </Typography>
    </Box>
  )
})

DiffRow.displayName = 'DiffRow'

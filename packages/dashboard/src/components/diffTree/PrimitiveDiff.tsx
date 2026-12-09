import React from 'react'

import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { syntaxColors } from '../../theme'

import type { PrimitiveDiffProps } from './types'
import { usePrimitiveDiff } from './usePrimitiveDiff'
import { monoStyle } from './utils'

/**
 *
 */
export const PrimitiveDiff: React.FC<PrimitiveDiffProps> = (props) => {
  const { label } = props
  const { bVal, aVal, beforeValueSx, afterValueSx } = usePrimitiveDiff(props)

  return (
    <Box sx={styles.root}>
      {label && (
        <Typography component="span" sx={styles.label}>
          {label}
        </Typography>
      )}
      {label && (
        <Typography component="span" sx={styles.colon}>
          :{' '}
        </Typography>
      )}
      <Typography component="span" sx={beforeValueSx}>
        {bVal.text}
      </Typography>
      <Typography component="span" sx={styles.arrow}>
        →
      </Typography>
      <Typography component="span" sx={afterValueSx}>
        {aVal.text}
      </Typography>
    </Box>
  )
}

const styles = {
  root: { py: 0.25, pl: 1 },
  label: { ...monoStyle, color: syntaxColors.key },
  colon: { ...monoStyle, color: 'text.disabled' },
  arrow: { ...monoStyle, color: 'text.disabled', mx: 0.75 },
}

import React from 'react'

import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { syntaxColors } from '../../theme'
import { JsonTree } from '../jsonTree'

import type { LeafOrTreeProps } from './types'
import { useLeafOrTree } from './useLeafOrTree'
import { formatValue, isPrimitive, monoStyle } from './utils'

/**
 *
 */
export const LeafOrTree: React.FC<LeafOrTreeProps> = (props) => {
  const { value, label, prefix } = props
  const { prefixSx, treePrefixSx, valueSx } = useLeafOrTree(props)

  if (isPrimitive(value)) {
    const formatted = formatValue(value)
    return (
      <Box sx={styles.primitiveRoot}>
        {prefix && (
          <Typography component="span" sx={prefixSx}>
            {prefix.symbol}
          </Typography>
        )}
        <Typography component="span" sx={styles.label}>
          {label}
        </Typography>
        <Typography component="span" sx={styles.colon}>
          :
        </Typography>
        <Typography component="span" sx={valueSx}>
          {formatted.text}
        </Typography>
      </Box>
    )
  }

  // For objects/arrays in added/removed — use full JsonTree so user can expand
  return (
    <Box sx={styles.treeRoot}>
      {prefix && (
        <Typography component="span" sx={treePrefixSx}>
          {prefix.symbol}
        </Typography>
      )}
      <JsonTree data={value} label={label} />
    </Box>
  )
}

const styles = {
  primitiveRoot: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 0.5,
    py: 0.25,
    pl: 1,
    ...monoStyle,
  },
  label: { ...monoStyle, color: syntaxColors.key, flexShrink: 0 },
  colon: { ...monoStyle, color: 'text.disabled', flexShrink: 0 },
  value: { ...monoStyle, wordBreak: 'break-all' },
  treeRoot: { display: 'flex', alignItems: 'flex-start', gap: 0.5 },
}

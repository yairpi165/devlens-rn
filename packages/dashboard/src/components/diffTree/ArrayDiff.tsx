import React from 'react'

import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { syntaxColors } from '../../theme'

import { DiffNode } from './DiffNode'
import type { ArrayDiffProps } from './types'
import { useArrayDiff } from './useArrayDiff'
import { monoStyle, objectRowSx } from './utils'

/**
 *
 */
export const ArrayDiff: React.FC<ArrayDiffProps> = (props) => {
  const { before, after, depth, hideUnchanged } = props
  const { visibleEntries, hiddenCount, expanded, handleToggle, rootSx, chevronSx } =
    useArrayDiff(props)

  return (
    <Box sx={rootSx}>
      <Box sx={styles.headerRow} onClick={handleToggle}>
        <ChevronRightIcon sx={chevronSx} />
        {props.label && <Typography sx={styles.label}>{props.label}</Typography>}
        {props.label && <Typography sx={styles.colon}>:</Typography>}
        <Typography sx={styles.count}>
          {`Array(${before.length})`}
          {before.length !== after.length && (
            <Typography component="span" sx={styles.sizeChange}>
              {` → Array(${after.length})`}
            </Typography>
          )}
        </Typography>
      </Box>
      {expanded && (
        <Box sx={styles.childrenContainer}>
          {visibleEntries.map(({ index, kind }) => (
            <DiffNode
              key={index}
              entryKey={String(index)}
              kind={kind}
              before={before[index]}
              after={after[index]}
              depth={depth}
              hideUnchanged={hideUnchanged}
            />
          ))}
          {hiddenCount > 0 && (
            <Typography sx={styles.hiddenText}>
              {hiddenCount} unchanged {hiddenCount === 1 ? 'item' : 'items'} hidden
            </Typography>
          )}
        </Box>
      )}
    </Box>
  )
}

const styles = {
  headerRow: { ...objectRowSx, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } },
  label: { ...monoStyle, color: syntaxColors.key },
  colon: { ...monoStyle, color: 'text.disabled', mx: 0.25 },
  count: { ...monoStyle, color: 'text.disabled' },
  sizeChange: { ...monoStyle, color: '#fbbf24' },
  childrenContainer: { borderLeft: 1, borderColor: 'divider', ml: 0.75, pl: 0.5 },
  hiddenText: { ...monoStyle, color: 'text.disabled', fontStyle: 'italic', py: 0.25, pl: 1 },
}

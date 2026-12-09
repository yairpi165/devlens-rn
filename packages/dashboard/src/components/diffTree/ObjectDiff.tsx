import React from 'react'

import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { syntaxColors } from '../../theme'

import { DiffNode } from './DiffNode'
import type { ObjectDiffProps } from './types'
import { useObjectDiff } from './useObjectDiff'
import { monoStyle, objectRowSx } from './utils'

/**
 *
 */
export const ObjectDiff: React.FC<ObjectDiffProps> = (props) => {
  const { before, after, depth, hideUnchanged } = props
  const { visibleEntries, hiddenCount, allKeys, expanded, handleToggle, rootSx, chevronSx } =
    useObjectDiff(props)

  return (
    <Box sx={rootSx}>
      <Box sx={styles.headerRow} onClick={handleToggle}>
        <ChevronRightIcon sx={chevronSx} />
        {props.label && <Typography sx={styles.label}>{props.label}</Typography>}
        {props.label && <Typography sx={styles.colon}>:</Typography>}
        <Typography sx={styles.count}>{`{${allKeys}}`}</Typography>
      </Box>
      {expanded && (
        <Box sx={styles.childrenContainer}>
          {visibleEntries.map(({ key, kind }) => (
            <DiffNode
              key={key}
              entryKey={key}
              kind={kind}
              before={before[key]}
              after={after[key]}
              depth={depth}
              hideUnchanged={hideUnchanged}
            />
          ))}
          {hiddenCount > 0 && (
            <Typography sx={styles.hiddenText}>
              {hiddenCount} unchanged {hiddenCount === 1 ? 'key' : 'keys'} hidden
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
  childrenContainer: { borderLeft: 1, borderColor: 'divider', ml: 0.75, pl: 0.5 },
  hiddenText: { ...monoStyle, color: 'text.disabled', fontStyle: 'italic', py: 0.25, pl: 1 },
}

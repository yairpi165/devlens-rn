import React from 'react'

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'

import { DiffTree } from './DiffTree'
import { LeafOrTree } from './LeafOrTree'
import { PrimitiveDiff } from './PrimitiveDiff'
import type { DiffNodeProps } from './types'
import { useDiffNode } from './useDiffNode'
import { isObject, opChipSx } from './utils'

/**
 *
 */
export const DiffNode: React.FC<DiffNodeProps> = (props) => {
  const { entryKey, kind, before, after, depth, hideUnchanged } = props
  const { prefix, label, addedRootSx, removedRootSx, modifiedRootSx } = useDiffNode(props)

  // Added — show only the new value
  if (kind === 'added') {
    return (
      <Box sx={addedRootSx}>
        <Box sx={styles.chipRow}>
          <Chip
            label={label!.text}
            size="small"
            color={label!.color}
            variant="outlined"
            sx={opChipSx}
          />
        </Box>
        <LeafOrTree
          value={after}
          label={entryKey}
          depth={depth + 1}
          prefix={prefix}
          hideUnchanged={hideUnchanged}
        />
      </Box>
    )
  }

  // Removed — show only the old value
  if (kind === 'removed') {
    return (
      <Box sx={removedRootSx}>
        <Box sx={styles.chipRow}>
          <Chip
            label={label!.text}
            size="small"
            color={label!.color}
            variant="outlined"
            sx={opChipSx}
          />
        </Box>
        <LeafOrTree
          value={before}
          label={entryKey}
          depth={depth + 1}
          prefix={prefix}
          hideUnchanged={hideUnchanged}
        />
      </Box>
    )
  }

  // Unchanged — dim
  if (kind === 'unchanged') {
    return (
      <Box sx={styles.unchangedRoot}>
        <LeafOrTree
          value={after}
          label={entryKey}
          depth={depth + 1}
          hideUnchanged={hideUnchanged}
        />
      </Box>
    )
  }

  // Modified — recurse if both are objects/arrays, otherwise show inline diff
  if ((isObject(before) && isObject(after)) || (Array.isArray(before) && Array.isArray(after))) {
    return (
      <Box sx={modifiedRootSx}>
        <Box sx={styles.modifiedChipRow}>
          <Chip
            label={label!.text}
            size="small"
            color={label!.color}
            variant="outlined"
            sx={opChipSx}
          />
        </Box>
        <DiffTree
          before={before}
          after={after}
          depth={depth + 1}
          label={entryKey}
          hideUnchanged={hideUnchanged}
        />
      </Box>
    )
  }

  // Primitive change
  return (
    <Box sx={modifiedRootSx}>
      <Box sx={styles.modifiedChipRow}>
        <Chip
          label={label!.text}
          size="small"
          color={label!.color}
          variant="outlined"
          sx={opChipSx}
        />
      </Box>
      <PrimitiveDiff before={before} after={after} label={entryKey} />
    </Box>
  )
}

const styles = {
  chipRow: { display: 'flex', alignItems: 'center', gap: 0.5, pl: 1, mb: 0.25 },
  unchangedRoot: { opacity: 0.4, py: 0.25 },
  modifiedChipRow: { display: 'flex', alignItems: 'center', gap: 0.5, pl: 1, pt: 0.25 },
}

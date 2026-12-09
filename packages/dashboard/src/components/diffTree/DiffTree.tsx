import React from 'react'

import Typography from '@mui/material/Typography'

import { ArrayDiff } from './ArrayDiff'
import { ObjectDiff } from './ObjectDiff'
import { PrimitiveDiff } from './PrimitiveDiff'
import type { DiffTreeProps } from './types'
import { isObject, MAX_DEPTH, monoStyle } from './utils'

/**
 *
 */
export const DiffTree: React.FC<DiffTreeProps> = ({
  before,
  after,
  depth = 0,
  label,
  hideUnchanged = false,
}) => {
  if (depth > MAX_DEPTH) {
    return <Typography sx={styles.maxDepth}>max depth reached</Typography>
  }

  // Both are objects — diff keys
  if (isObject(before) && isObject(after)) {
    return (
      <ObjectDiff
        before={before}
        after={after}
        depth={depth}
        label={label}
        hideUnchanged={hideUnchanged}
      />
    )
  }

  // Both are arrays — diff items
  if (Array.isArray(before) && Array.isArray(after)) {
    return (
      <ArrayDiff
        before={before}
        after={after}
        depth={depth}
        label={label}
        hideUnchanged={hideUnchanged}
      />
    )
  }

  // Primitive or type mismatch — show before/after inline
  return <PrimitiveDiff before={before} after={after} label={label} />
}

const styles = {
  maxDepth: { ...monoStyle, color: 'text.disabled', fontStyle: 'italic' },
}

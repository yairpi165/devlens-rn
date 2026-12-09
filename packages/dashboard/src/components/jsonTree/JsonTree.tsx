import React from 'react'

import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

import { syntaxColors } from '../../theme'

import { chevronBaseSx, MAX_ARRAY_PREVIEW, MAX_DEPTH, monoStyle } from './constants'
import { HighlightText } from './HighlightText'
import type { JsonTreeProps, LeafProps } from './types'
import { useJsonTree } from './useJsonTree'

/**
 *
 */
export const JsonTree: React.FC<JsonTreeProps> = (props) => {
  const { data, depth = 0, label, search, focus, expandPaths } = props
  const { term, isFocusMode, currentPath, hasMatch, expanded, handleToggle, chevronSx } =
    useJsonTree(props)

  // Hide non-matching branches only in search mode (not focus mode)
  if (term && !isFocusMode && !hasMatch) return null

  if (depth > MAX_DEPTH) {
    return <Typography sx={styles.maxDepth}>max depth reached</Typography>
  }

  // Primitives
  if (data === null)
    return <Leaf label={label} value="null" color={syntaxColors.null} search={term} />
  if (data === undefined)
    return <Leaf label={label} value="undefined" color={syntaxColors.null} search={term} />
  if (typeof data === 'boolean')
    return <Leaf label={label} value={String(data)} color={syntaxColors.boolean} search={term} />
  if (typeof data === 'number')
    return <Leaf label={label} value={String(data)} color={syntaxColors.number} search={term} />
  if (typeof data === 'string') {
    return <Leaf label={label} value={`"${data}"`} color={syntaxColors.string} search={term} />
  }

  // Arrays
  if (Array.isArray(data)) {
    const isEmpty = data.length === 0
    return (
      <Box sx={depth > 0 ? styles.indented : undefined}>
        <Box
          sx={isEmpty ? styles.headerDefault : styles.headerClickable}
          onClick={isEmpty ? undefined : handleToggle}
        >
          {!isEmpty && <ChevronRightIcon sx={chevronSx} />}
          {label && <HighlightText text={label} search={term} color={syntaxColors.key} />}
          {label && <Typography sx={styles.colon}>:</Typography>}
          <Typography sx={styles.count}>{isEmpty ? '[]' : `Array(${data.length})`}</Typography>
        </Box>
        {expanded && !isEmpty && (
          <Box sx={styles.childrenContainer}>
            {data.slice(0, MAX_ARRAY_PREVIEW).map((item, i) => (
              <JsonTree
                key={i}
                data={item}
                depth={depth + 1}
                label={String(i)}
                search={search}
                focus={focus}
                expandPaths={expandPaths}
                _pathPrefix={currentPath}
              />
            ))}
            {data.length > MAX_ARRAY_PREVIEW && (
              <Typography sx={styles.moreItems}>
                +{data.length - MAX_ARRAY_PREVIEW} more items
              </Typography>
            )}
          </Box>
        )}
      </Box>
    )
  }

  // Objects
  if (typeof data === 'object') {
    const keys = Object.keys(data as Record<string, unknown>)
    const isEmpty = keys.length === 0
    return (
      <Box sx={depth > 0 ? styles.indented : undefined}>
        <Box
          sx={isEmpty ? styles.headerDefault : styles.headerClickable}
          onClick={isEmpty ? undefined : handleToggle}
        >
          {!isEmpty && <ChevronRightIcon sx={chevronSx} />}
          {label && <HighlightText text={label} search={term} color={syntaxColors.key} />}
          {label && <Typography sx={styles.colon}>:</Typography>}
          <Typography sx={styles.count}>{isEmpty ? '{}' : `{${keys.length}}`}</Typography>
        </Box>
        {expanded && !isEmpty && (
          <Box sx={styles.childrenContainer}>
            {keys.map((key) => (
              <JsonTree
                key={key}
                data={(data as Record<string, unknown>)[key]}
                depth={depth + 1}
                label={key}
                search={search}
                focus={focus}
                expandPaths={expandPaths}
                _pathPrefix={currentPath}
              />
            ))}
          </Box>
        )}
      </Box>
    )
  }

  return <Leaf label={label} value={String(data)} color="#e4e5ed" search={term} />
}

const Leaf: React.FC<LeafProps> = ({ label, value, color, search = '' }) => (
  <Box sx={styles.leaf}>
    {label && (
      <>
        <Box component="span" sx={styles.leafLabel}>
          <HighlightText text={label} search={search} color={syntaxColors.key} />
        </Box>
        <Typography component="span" sx={styles.leafColon}>
          :
        </Typography>
      </>
    )}
    <Box component="span" sx={styles.leafValue}>
      <HighlightText text={value} search={search} color={color} />
    </Box>
  </Box>
)

const headerBase = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  borderRadius: 0.5,
  px: 0.5,
  py: 0.25,
  ml: -0.5,
}

const styles = {
  maxDepth: { ...monoStyle, color: 'text.disabled', fontStyle: 'italic' },
  indented: { ml: 1.5 },
  headerDefault: {
    ...headerBase,
    cursor: 'default',
  },
  headerClickable: {
    ...headerBase,
    cursor: 'pointer',
    '&:hover': { bgcolor: 'action.hover' },
  },
  chevron: chevronBaseSx,
  colon: { ...monoStyle, color: 'text.disabled', mx: 0.25 },
  count: { ...monoStyle, color: 'text.disabled' },
  childrenContainer: { borderLeft: 1, borderColor: 'divider', ml: 0.75, pl: 0.5 },
  moreItems: {
    ...monoStyle,
    color: 'text.disabled',
    fontStyle: 'italic',
    py: 0.25,
    pl: 1,
  },
  leaf: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 0.5,
    py: 0.25,
    pl: 1,
    minWidth: 0,
    ...monoStyle,
  },
  leafLabel: { flexShrink: 0 },
  leafColon: { ...monoStyle, color: 'text.disabled', flexShrink: 0 },
  leafValue: { minWidth: 0, wordBreak: 'break-all', overflowWrap: 'break-word' },
}

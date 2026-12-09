import React from 'react'

import { ListItemButton, Typography } from '@mui/material'

import type { ActionItemProps } from './types'
import { useActionItemList } from './useActionItemList'

/**
 *
 */
export const ActionItem: React.FC<ActionItemProps> = React.memo(
  ({ action, index, isSelected, onSelect }) => {
    const { bodyStyle, time, handleClick } = useActionItemList({
      action,
      index,
      isSelected,
      onSelect,
    })

    return (
      <ListItemButton selected={isSelected} onClick={handleClick} sx={styles.list}>
        <Typography variant="caption" sx={styles.time}>
          {time}
        </Typography>
        <Typography variant="body2" noWrap sx={bodyStyle}>
          {action.type}
        </Typography>
      </ListItemButton>
    )
  },
)

ActionItem.displayName = 'ActionItem'

const styles = {
  list: {
    py: 0.75,
    px: 1.5,
    gap: 1.5,
    borderBottom: 1,
    borderColor: 'divider',
  },
  time: {
    fontFamily: '"JetBrains Mono", monospace',
    color: 'text.disabled',
    flexShrink: 0,
    fontVariantNumeric: 'tabular-nums',
  },
}

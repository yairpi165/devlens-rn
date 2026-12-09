import React from 'react'

import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'

import { FONT_SIZE_SM, MONO_FONT } from '../../constants'

import type { KeyListItemProps } from './types'
import { useKeyListItem } from './useKeyListItem'

// ── Sx constants ────────────────────────────────────────────────────

const listItemSx = { borderBottom: 1, borderColor: 'divider' } as const

const listItemTextSx = {
  fontFamily: MONO_FONT,
  fontSize: FONT_SIZE_SM,
} as const

const PRIMARY_TYPOGRAPHY_PROPS = {
  variant: 'body2' as const,
  noWrap: true,
  sx: listItemTextSx,
}

// ── KeyListItem ─────────────────────────────────────────────────────

/**
 *
 */
export const KeyListItem: React.FC<KeyListItemProps> = (props) => {
  const { keyName, isSelected } = props
  const { handleClick } = useKeyListItem(props)

  return (
    <ListItemButton selected={isSelected} onClick={handleClick} sx={listItemSx}>
      <ListItemText primary={keyName} primaryTypographyProps={PRIMARY_TYPOGRAPHY_PROPS} />
    </ListItemButton>
  )
}
